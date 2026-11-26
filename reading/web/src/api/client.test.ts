import { beforeEach, describe, expect, it } from 'vitest';
import { createServerApi } from './client';
import { ApiError } from './errors';
import { clearSession, getSessionToken, type SessionDeps } from './session';

const DAY_MS = 24 * 60 * 60 * 1000;

interface Call {
  url: string;
  method: string;
  authorization: string | null;
}

/** 토큰별 응답을 정한 가짜 서버. `validTokens` 에 없는 토큰은 401 */
function fakeServer(validTokens: Set<string>) {
  const calls: Call[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    const auth = headers.get('Authorization');
    calls.push({ url: String(input), method: init?.method ?? 'GET', authorization: auth });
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
  return { calls, fetchImpl };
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
