// 서버를 부르는 코드는 이 파일에만 둔다. 화면은 src/api/queries.ts 의 훅을 쓴다.
//
// ┌─ 가짜 ↔ 실제 서버를 바꾸는 지점 ─────────────────────────────────────────────┐
// │ VITE_API_BASE_URL 이 비어 있거나 VITE_API_MODE=fake 이면 src/fake/ 의 가짜 데이터, │
// │ 아니면 fetch 로 실제 서버(reading/server)를 부른다. 아래 `resolveApi()` 한 곳이다. │
// └──────────────────────────────────────────────────────────────────────────────┘

import { fakeApi } from '../fake/fakeApi';
import { ApiError } from './errors';
import type {
  ApiErrorBody,
  HomeResponse,
  PromptResponse,
  QuoteDetailResponse,
  ReflectionRequest,
  ReflectionResult,
  TodayResponse,
} from './types';

/** 서버 설계 5절의 경로와 1:1. 주석의 화면 코드는 시안 prototype.html */
export interface ReadingApi {
  /** D1 홈: 오늘의 문장, 최근 문장 5개, 알림 상태 (`GET /api/home`) */
  getHome(): Promise<HomeResponse>;
  /** C1 오늘 돌아온 문장 (`GET /api/today`) */
  getToday(): Promise<TodayResponse>;
  /** C2 곱씹기 질문 (`GET /api/quotes/{id}/prompt`) */
  getPrompt(quoteId: number): Promise<PromptResponse>;
  /** C2·C3 생각 남기기 또는 건너뛰기 (`POST /api/quotes/{id}/reflections`). 돌아올 날이 아니면 409 QUOTE_NOT_DUE */
  postReflection(quoteId: number, request: ReflectionRequest): Promise<ReflectionResult>;
  /** C3·D2 문장 + 생각 타임라인 (`GET /api/quotes/{id}`) */
  getQuote(quoteId: number): Promise<QuoteDetailResponse>;
}

export { ApiError, apiErrorCodes, isApiError } from './errors';

export type ApiMode = 'fake' | 'server';

/** 빌드 환경 변수로 어느 쪽을 쓸지 정한다. 코드에 주소를 넣지 않는다 */
export function resolveApiMode(env: ImportMetaEnv = import.meta.env): ApiMode {
  if (env.VITE_API_MODE === 'fake') return 'fake';
  if (env.VITE_API_MODE === 'server') return 'server';
  return env.VITE_API_BASE_URL ? 'server' : 'fake';
}

// 세션 토큰(`POST /api/session`, anonKey 교환)은 다음 조각에서 src/sdk/session.ts 가 넣는다.
// 지금은 비어 있으면 Authorization 헤더를 보내지 않는다.
let sessionToken: string | null = null;
export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

function createServerApi(baseUrl: string): ReadingApi {
  const base = baseUrl.replace(/\/+$/, '');

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set('Accept', 'application/json');
    if (init?.body) headers.set('Content-Type', 'application/json');
    if (sessionToken) headers.set('Authorization', `Bearer ${sessionToken}`);

    const res = await fetch(`${base}${path}`, { ...init, headers });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      throw new ApiError(res.status, body);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  return {
    getHome: () => request<HomeResponse>('/api/home'),
    getToday: () => request<TodayResponse>('/api/today'),
    getPrompt: (quoteId) => request<PromptResponse>(`/api/quotes/${quoteId}/prompt`),
    postReflection: (quoteId, body) =>
      request<ReflectionResult>(`/api/quotes/${quoteId}/reflections`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getQuote: (quoteId) => request<QuoteDetailResponse>(`/api/quotes/${quoteId}`),
  };
}

function resolveApi(): ReadingApi {
  const mode = resolveApiMode();
  if (mode === 'fake') return fakeApi;
  return createServerApi(import.meta.env.VITE_API_BASE_URL);
}

/** 앱 전체가 쓰는 API 구현. 모듈 로드 시점에 한 번 고른다 */
export const api: ReadingApi = resolveApi();
