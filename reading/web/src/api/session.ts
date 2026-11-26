// 세션: 인증 코드 → `POST /api/session` → 세션 토큰. 토큰을 기기에 보관하고(localStorage) 모든 요청의 Authorization 헤더에 싣는다.
// 서버 설계 3절(backend-design.md): 토큰은 서버가 발급한 무작위 값, 만료 30일. 만료·탈퇴 뒤에는 401 → 다시 교환한다.
//
// 흐름 (frontend-stack.md 2절 "진입"):
//   앱 시작 → ensureSession()
//     ├ 저장된 토큰이 있고 만료 전 → 그대로 재사용 (인증 코드를 새로 받지 않는다)
//     └ 없음·만료 → deps.createAuthCode() → deps.exchange(code) → 저장
//   요청이 401 → invalidateSession(그 요청이 쓴 토큰) → ensureSession() → 한 번 다시 보낸다 (client.ts)
//     · 동시 요청 여러 건이 함께 401 이 나도 교환은 한 번: 진행 중인 교환(inFlight)이 있으면 함께 기다린다
//     · 다른 요청이 이미 새 토큰을 받은 뒤 늦게 도착한 401 은 새 토큰을 버리지 않는다 (토큰이 같을 때만 버림)
//   탈퇴 → clearSession() (queries.ts). 진행 중인 교환은 끊지 않는다 — 끊으면 다음 호출이 교환을 또 시작한다 (D-I20)
//   실패하면 "잠시 후 다시 열어 주세요" + 다시 시도 (app/SessionGate.tsx). 로컬 전용 모드는 만들지 않는다 (frontend-stack.md J2: 데이터가 서버에만 있음)
//
// 가짜 ↔ 실제 전환점: `defaultSessionDeps()` 한 곳. 인증 코드는 config.ts 의 VITE_AUTH_CODE_SOURCE, 교환은 VITE_API_MODE 를 따른다.
// 이 파일은 client.ts 를 import 하지 않는다 (client.ts 가 이 파일을 쓴다).

import { fakeCreateSession } from '../fake/fakeApi';
import { createFakeAuthCode } from '../fake/fakeSession';
import { apiBaseUrl, resolveApiMode, resolveAuthCodeSource } from './config';
import { ApiError } from './errors';
import type { ApiErrorBody, SessionRequest, SessionResponse } from './types';

const STORAGE_KEY = 'sentence-diary.session';
/** 만료가 이보다 가까우면 미리 다시 교환한다 (기기 시계 오차·요청 중 만료 방지) */
const EXPIRY_MARGIN_MS = 60 * 1000;

export interface StoredSession {
  token: string;
  /** ISO 시각 (서버 `expiresAt`) */
  expiresAt: string;
}

export interface SessionDeps {
  /** 토스 SDK(또는 가짜)에서 일회용 인증 코드를 받는다 */
  createAuthCode: () => Promise<string>;
  /** `POST /api/session` */
  exchange: (authCode: string) => Promise<SessionResponse>;
  /** 테스트용 시계 */
  now?: () => number;
  /** 테스트용 저장소. null 이면 보관하지 않는다 */
  storage?: Storage | null;
}

export type SessionOutcome =
  /** 쓸 수 있는 토큰이 있다. `reused` 면 저장된 세션을 그대로 썼다 */
  | { status: 'ready'; reused: boolean; newUser: boolean }
  /** 인증 코드 발급 또는 교환 실패. 사용자에게는 `message` 만 보인다 */
  | { status: 'failed'; message: string };

export const sessionMessages = {
  failedTitle: '잠시 후 다시 열어 주세요',
  failed: '문장일기에 연결하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.',
} as const;

function localStore(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function pickStorage(deps: SessionDeps): Storage | null {
  return deps.storage === undefined ? localStore() : deps.storage;
}

export function readStoredSession(storage: Storage | null = localStore()): StoredSession | null {
  const raw = storage?.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.token !== 'string' || typeof parsed.expiresAt !== 'string') return null;
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

function isUsable(session: StoredSession, nowMs: number): boolean {
  const expiresMs = Date.parse(session.expiresAt);
  return Number.isFinite(expiresMs) && expiresMs - nowMs > EXPIRY_MARGIN_MS;
}

// 지금 쓰는 세션. 모듈 하나가 앱 전체에 하나다 (client.ts 가 요청마다 토큰을 읽는다).
// 메모리가 기준이고 localStorage 는 앱을 다시 열 때를 위한 보관이다 — 저장소가 없어도(차단·테스트) 한 번 받은 토큰은 재사용한다.
let current: StoredSession | null = null;
// 진행 중인 교환. clearSession/invalidateSession 은 이것을 건드리지 않는다 (아래 설명)
let inFlight: Promise<SessionOutcome> | null = null;

export function getSessionToken(): string | null {
  return current?.token ?? null;
}

/**
 * 토큰을 버린다 (탈퇴). 다음 ensureSession() 이 새로 교환한다.
 * 진행 중인 교환은 끊지 않는다: 끊으면(inFlight = null) 같은 순간에 401 을 받은 다음 요청이 교환을 또 시작해
 * 서버 세션이 두 개 생기고, 먼저 끝난 교환의 토큰은 버려졌다 (D-I5e 의 약점, D-I20 에서 고침).
 * 진행 중인 교환이 끝나면 그 결과가 `current` 를 다시 채운다.
 */
export function clearSession(storage: Storage | null = localStore()): void {
  current = null;
  storage?.removeItem(STORAGE_KEY);
}

/**
 * 서버가 401 로 거절한 토큰을 버린다 (client.ts 의 재시도 경로).
 * 거절된 토큰이 지금 토큰과 다르면 — 다른 요청이 그 사이 이미 새 토큰을 받았다는 뜻 — 아무것도 하지 않는다.
 * 그래야 늦게 도착한 401 이 방금 받은 새 토큰을 버리고 교환을 한 번 더 일으키지 않는다.
 * @returns 실제로 버렸으면 true
 */
export function invalidateSession(rejectedToken: string, storage: Storage | null = localStore()): boolean {
  if (!current || current.token !== rejectedToken) return false;
  clearSession(storage);
  return true;
}

/**
 * 쓸 수 있는 세션을 보장한다. 동시에 여러 번 불려도 교환은 한 번만 한다 (401 이 여러 요청에서 함께 날 때).
 * 예외를 던지지 않고 `status` 로 돌려줘 화면이 대안을 고르게 한다.
 */
export function ensureSession(deps: SessionDeps = defaultSessionDeps()): Promise<SessionOutcome> {
  if (inFlight) return inFlight;
  const run = establish(deps).finally(() => {
    if (inFlight === run) inFlight = null;
  });
  inFlight = run;
  return run;
}

async function establish(deps: SessionDeps): Promise<SessionOutcome> {
  const storage = pickStorage(deps);
  const nowMs = (deps.now ?? Date.now)();

  if (current && isUsable(current, nowMs)) {
    return { status: 'ready', reused: true, newUser: false };
  }

  const stored = readStoredSession(storage);
  if (stored && isUsable(stored, nowMs)) {
    current = stored;
    return { status: 'ready', reused: true, newUser: false };
  }
  if (stored) storage?.removeItem(STORAGE_KEY);

  try {
    const authCode = await deps.createAuthCode();
    if (!authCode) throw new Error('empty auth code');
    const issued = await deps.exchange(authCode);
    if (!issued?.token) throw new Error('empty token');
    current = { token: issued.token, expiresAt: issued.expiresAt };
    storage?.setItem(STORAGE_KEY, JSON.stringify(current));
    return { status: 'ready', reused: false, newUser: issued.newUser };
  } catch {
    current = null;
    return { status: 'failed', message: sessionMessages.failed };
  }
}

/** 실제 서버 `POST /api/session`. 인증 헤더 없이 보낸다 (BearerAuthFilter 예외 경로) */
export function exchangeWithServer(baseUrl: string): SessionDeps['exchange'] {
  return async (authCode) => {
    const res = await fetch(`${baseUrl}/api/session`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ authCode } satisfies SessionRequest),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      throw new ApiError(res.status, body);
    }
    return (await res.json()) as SessionResponse;
  };
}

/**
 * ┌─ 세션의 가짜 ↔ 실제 전환점 ──────────────────────────────────────────────────────┐
 * │ 교환: 가짜 데이터 모드면 src/fake/fakeApi.ts 의 fakeCreateSession, 아니면 실제 서버.      │
 * │ 인증 코드: VITE_AUTH_CODE_SOURCE 가 fake(기본: 가짜 데이터 모드)면 src/fake/fakeSession.ts, │
 * │           sdk(기본: 서버 모드)면 src/sdk/session.ts (토스 앱 안에서만 된다).              │
 * └──────────────────────────────────────────────────────────────────────────────────┘
 * 가짜 모듈은 client.ts 가 이미 번들에 넣으므로 정적으로 import 한다. SDK 는 sdk/notification.ts 와 같이 쓸 때 불러온다.
 */
export function defaultSessionDeps(): SessionDeps {
  const fakeApiMode = resolveApiMode() === 'fake';
  const fakeAuthCode = resolveAuthCodeSource() === 'fake';
  return {
    createAuthCode: fakeAuthCode
      ? () => createFakeAuthCode()
      : async () => (await import('../sdk/session')).createAuthCodeWithSdk(),
    exchange: fakeApiMode ? fakeCreateSession : exchangeWithServer(apiBaseUrl()),
  };
}
