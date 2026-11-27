import { beforeEach, describe, expect, it } from 'vitest';
import { createServerApi } from './client';
import { ApiError } from './errors';
import { clearSession, ensureSession, getSessionToken, type SessionDeps } from './session';

const DAY_MS = 24 * 60 * 60 * 1000;

interface Call {
  url: string;
  method: string;
  authorization: string | null;
}

/**
 * 토큰별 응답을 정한 가짜 서버. `validTokens` 에 없는 토큰은 401.
 * `hold(n)` 은 n번째(1부터) 요청의 응답을 `release()` 할 때까지 붙잡아 "늦게 도착한 응답"을 만든다.
 */
function fakeServer(validTokens: Set<string>) {
  const calls: Call[] = [];
  const holds = new Map<number, Promise<void>>();
  const hold = (nth: number) => {
    let release!: () => void;
    holds.set(
      nth,
      new Promise<void>((r) => {
        release = r;
      }),
    );
    return release;
  };
  const fetchImpl: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    const auth = headers.get('Authorization');
    calls.push({ url: String(input), method: init?.method ?? 'GET', authorization: auth });
    await holds.get(calls.length);
    const token = auth?.replace(/^Bearer /, '') ?? '';
    if (!validTokens.has(token)) {
      return new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: '세션이 없습니다.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', 'WWW-Authenticate': 'Bearer' },
      });
    }
    return new Response(
      JSON.stringify({
        notifyTime: null,
        notifyAgreed: false,
        onboarded: false,
        createdAt: '2026-11-26T00:00:00Z',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };
  return { calls, fetchImpl, hold };
}

function storeSession(token: string) {
  window.localStorage.setItem(
    'sentence-diary.session',
    JSON.stringify({ token, expiresAt: new Date(Date.now() + DAY_MS).toISOString() }),
  );
}

function sessionDeps(tokens: string[]): SessionDeps & { exchanges: number } {
  let i = 0;
  const stats = { exchanges: 0 };
  return {
    createAuthCode: async () => `code-${i + 1}`,
    exchange: async () => {
      stats.exchanges += 1;
      const token = tokens[i] ?? `token-${i + 1}`;
      i += 1;
      return { token, expiresAt: new Date(Date.now() + 30 * DAY_MS).toISOString(), newUser: false };
    },
    get exchanges() {
      return stats.exchanges;
    },
  };
}

describe('실제 서버 클라이언트의 세션 처리', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
  });

  it('토큰이 없으면 먼저 세션을 받고 Authorization: Bearer 를 붙여 보낸다', async () => {
    const server = fakeServer(new Set(['first']));
    const deps = sessionDeps(['first']);
    const api = createServerApi('https://api.example.test/', { fetch: server.fetchImpl, sessionDeps: deps });

    const me = await api.getMe();

    expect(me.onboarded).toBe(false);
    expect(deps.exchanges).toBe(1);
    expect(server.calls).toEqual([
      { url: 'https://api.example.test/api/me', method: 'GET', authorization: 'Bearer first' },
    ]);
  });

  it('401 이면 토큰을 버리고 새로 받아 한 번 다시 보낸다 (세션 만료·탈퇴 뒤 재진입)', async () => {
    window.localStorage.setItem(
      'sentence-diary.session',
      JSON.stringify({ token: 'expired-on-server', expiresAt: new Date(Date.now() + DAY_MS).toISOString() }),
    );
    const server = fakeServer(new Set(['fresh']));
    const deps = sessionDeps(['fresh']);
    const api = createServerApi('https://api.example.test', { fetch: server.fetchImpl, sessionDeps: deps });

    const me = await api.getMe();

    expect(me.notifyAgreed).toBe(false);
    expect(deps.exchanges).toBe(1);
    expect(server.calls.map((c) => c.authorization)).toEqual(['Bearer expired-on-server', 'Bearer fresh']);
    expect(getSessionToken()).toBe('fresh');
  });

  it('다시 받은 토큰도 401 이면 더 반복하지 않고 ApiError(401) 를 던진다', async () => {
    const server = fakeServer(new Set());
    const deps = sessionDeps(['a', 'b']);
    const api = createServerApi('https://api.example.test', { fetch: server.fetchImpl, sessionDeps: deps });

    await expect(api.getMe()).rejects.toBeInstanceOf(ApiError);
    await expect(api.getMe().catch((e: ApiError) => e.status)).resolves.toBe(401);
    // 첫 호출: 발급 a → 401 → 발급 b → 401 (2번 전송). 둘째 호출: b 로 401 → 발급 → 401 (2번 전송)
    expect(server.calls.length).toBe(4);
  });

  it('동시 요청 여러 건이 함께 401 이어도 교환은 한 번이고 모두 새 토큰으로 다시 보낸다 (D-I20)', async () => {
    storeSession('stale');
    const server = fakeServer(new Set(['fresh']));
    const deps = sessionDeps(['fresh', 'never-2', 'never-3']);
    const api = createServerApi('https://api.example.test', { fetch: server.fetchImpl, sessionDeps: deps });
    // 앱 시작 때 SessionGate 가 세션을 먼저 받아 둔 상태. 세 요청이 모두 stale 로 함께 나간다
    await ensureSession(deps);

    const results = await Promise.all([api.getMe(), api.getHome(), api.getToday()]);

    expect(results).toHaveLength(3);
    expect(deps.exchanges).toBe(1);
    expect(getSessionToken()).toBe('fresh');
    const auths = server.calls.map((c) => c.authorization);
    expect(auths.slice(0, 3)).toEqual(['Bearer stale', 'Bearer stale', 'Bearer stale']);
    expect(auths.slice(3)).toEqual(['Bearer fresh', 'Bearer fresh', 'Bearer fresh']);
  });

  it('다른 요청이 이미 새 토큰을 받은 뒤 늦게 도착한 401 은 새 토큰을 버리지 않고 바로 다시 보낸다 (D-I20)', async () => {
    storeSession('stale');
    const server = fakeServer(new Set(['fresh']));
    const deps = sessionDeps(['fresh', 'never-2']);
    const api = createServerApi('https://api.example.test', { fetch: server.fetchImpl, sessionDeps: deps });
    await ensureSession(deps);

    // 2번째 요청(B 의 첫 전송)의 401 응답을 붙잡아 둔다
    const releaseB = server.hold(2);
    const a = api.getMe();
    const b = api.getHome();
    // A: stale 401 → 교환(fresh) → 재전송 200. 이 동안 B 의 401 은 아직 도착하지 않았다
    await a;
    expect(getSessionToken()).toBe('fresh');
    expect(deps.exchanges).toBe(1);

    // B 의 401 이 이제 도착한다. 보낸 토큰(stale) ≠ 지금 토큰(fresh) 이므로 버리지 않고 fresh 로 재전송
    releaseB();
    await b;
    expect(deps.exchanges).toBe(1);
    expect(getSessionToken()).toBe('fresh');
    expect(server.calls.map((c) => c.authorization)).toEqual([
      'Bearer stale',
      'Bearer stale',
      'Bearer fresh',
      'Bearer fresh',
    ]);
  });

  it('세션을 받지 못하면 서버를 부르지 않은 채 요청이 실패한다 (로컬 전용 모드 없음)', async () => {
    const server = fakeServer(new Set(['x']));
    const deps: SessionDeps = {
      createAuthCode: async () => {
        throw new Error('not in toss');
      },
      exchange: async () => {
        throw new Error('unreachable');
      },
    };
    const api = createServerApi('https://api.example.test', { fetch: server.fetchImpl, sessionDeps: deps });

    await expect(api.getMe()).rejects.toMatchObject({ status: 401 });
    // 세션 없이 보낸 요청 1번(토큰 없음 → 401)과, 복구 실패 뒤 더 보내지 않음
    expect(server.calls.map((c) => c.authorization)).toEqual([null]);
  });
});

describe('POST /api/captures (D-I32)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
    storeSession('cap');
  });

  it('이미지를 multipart/form-data 의 image 파트로 보내고, JSON Content-Type 을 억지로 넣지 않는다', async () => {
    let received: {
      contentType: string | null;
      body: unknown;
      signal: AbortSignal | null | undefined;
    } | null = null;
    const fetchImpl: typeof fetch = async (_input, init) => {
      received = {
        contentType: new Headers(init?.headers).get('Content-Type'),
        body: init?.body,
        signal: init?.signal,
      };
      return new Response(JSON.stringify({ captureId: 7, text: '가. 나.', spans: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const api = createServerApi('https://api.example.test', {
      fetch: fetchImpl,
      sessionDeps: sessionDeps(['cap']),
    });

    const result = await api.createCapture(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }));

    expect(result).toEqual({ captureId: 7, text: '가. 나.', spans: [] });
    expect(received).not.toBeNull();
    const call = received!;
    // 브라우저가 boundary 를 붙인 multipart 를 넣도록 우리는 Content-Type 을 정하지 않는다
    expect(call.contentType).toBeNull();
    expect(call.body).toBeInstanceOf(FormData);
    const part = (call.body as FormData).get('image');
    expect(part).toBeInstanceOf(Blob);
    expect((part as Blob).size).toBe(3);
    expect(call.signal).toBeInstanceOf(AbortSignal);
  });

  it('제한 시간이 끝나 fetch 가 TimeoutError 를 던지면 CLIENT_TIMEOUT ApiError 로 바꾼다', async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new DOMException('timed out', 'TimeoutError');
    };
    const api = createServerApi('https://api.example.test', {
      fetch: fetchImpl,
      sessionDeps: sessionDeps(['cap']),
    });

    await expect(api.createCapture(new Blob([new Uint8Array([1])]))).rejects.toMatchObject({
      name: 'ApiError',
      code: 'CLIENT_TIMEOUT',
    });
  });

  it('서버 오류 본문의 코드를 그대로 전한다 (413 IMAGE_TOO_LARGE)', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(JSON.stringify({ code: 'IMAGE_TOO_LARGE', message: '너무 큽니다' }), {
        status: 413,
        headers: { 'Content-Type': 'application/json' },
      });
    const api = createServerApi('https://api.example.test', {
      fetch: fetchImpl,
      sessionDeps: sessionDeps(['cap']),
    });

    await expect(api.createCapture(new Blob([new Uint8Array([1])]))).rejects.toMatchObject({
      status: 413,
      code: 'IMAGE_TOO_LARGE',
    });
  });
});
