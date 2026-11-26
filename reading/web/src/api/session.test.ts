import { beforeEach, describe, expect, it } from 'vitest';
import { createFakeAuthCode, resetFakeAnonKey } from '../fake/fakeSession';
import { fakeCreateSession, fakeLatencyMs, fakeSessionStats, fakeState } from '../fake/fakeApi';
import {
  clearSession,
  ensureSession,
  getSessionToken,
  readStoredSession,
  sessionMessages,
  type SessionDeps,
} from './session';

const DAY_MS = 24 * 60 * 60 * 1000;

function okDeps(overrides: Partial<SessionDeps> = {}): SessionDeps & { codes: number; exchanges: string[] } {
  const stats = { codes: 0, exchanges: [] as string[] };
  return {
    createAuthCode: async () => {
      stats.codes += 1;
      return `code-${stats.codes}`;
    },
    exchange: async (code) => {
      stats.exchanges.push(code);
      return {
        token: `token-for-${code}`,
        expiresAt: new Date(Date.now() + 30 * DAY_MS).toISOString(),
        newUser: true,
      };
    },
    ...overrides,
    get codes() {
      return stats.codes;
    },
    get exchanges() {
      return stats.exchanges;
    },
  };
}

describe('세션 (anonKey 교환 → 토큰 보관)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
  });

  it('저장된 세션이 없으면 인증 코드를 받아 교환하고 토큰을 기기에 남긴다', async () => {
    const deps = okDeps();
    const outcome = await ensureSession(deps);

    expect(outcome).toEqual({ status: 'ready', reused: false, newUser: true });
    expect(deps.codes).toBe(1);
    expect(deps.exchanges).toEqual(['code-1']);
    expect(getSessionToken()).toBe('token-for-code-1');
    expect(readStoredSession()?.token).toBe('token-for-code-1');
  });

  it('저장된 세션이 만료 전이면 인증 코드를 새로 받지 않고 재사용한다', async () => {
    window.localStorage.setItem(
      'sentence-diary.session',
      JSON.stringify({ token: 'kept', expiresAt: new Date(Date.now() + 10 * DAY_MS).toISOString() }),
    );
    const deps = okDeps();
    const outcome = await ensureSession(deps);

    expect(outcome).toEqual({ status: 'ready', reused: true, newUser: false });
    expect(deps.codes).toBe(0);
    expect(deps.exchanges).toEqual([]);
    expect(getSessionToken()).toBe('kept');
  });

  it('저장된 세션이 만료됐거나 1분 안에 만료되면 버리고 다시 교환한다', async () => {
    window.localStorage.setItem(
      'sentence-diary.session',
      JSON.stringify({ token: 'stale', expiresAt: new Date(Date.now() + 30 * 1000).toISOString() }),
    );
    const deps = okDeps();
    const outcome = await ensureSession(deps);

    expect(outcome.status).toBe('ready');
    expect(deps.exchanges).toEqual(['code-1']);
    expect(getSessionToken()).toBe('token-for-code-1');
    expect(readStoredSession()?.token).toBe('token-for-code-1');
  });

  it('깨진 저장값은 무시하고 새로 교환한다', async () => {
    window.localStorage.setItem('sentence-diary.session', '{not json');
    const outcome = await ensureSession(okDeps());
    expect(outcome.status).toBe('ready');
    expect(getSessionToken()).toBe('token-for-code-1');
  });

  it('인증 코드 발급에 실패하면 failed 와 사용자 문구를 돌려주고 토큰은 없다', async () => {
    const deps = okDeps({
      createAuthCode: async () => {
        throw new Error('not in toss app');
      },
    });
    const outcome = await ensureSession(deps);

    expect(outcome).toEqual({ status: 'failed', message: sessionMessages.failed });
    expect(deps.exchanges).toEqual([]);
    expect(getSessionToken()).toBeNull();
    expect(readStoredSession()).toBeNull();
  });

  it('서버 교환이 실패하면 failed, 다시 시도하면 새 코드로 다시 교환한다', async () => {
    let fail = true;
    const deps = okDeps({
      exchange: async (code) => {
        if (fail) throw new Error('502');
        return { token: `t-${code}`, expiresAt: new Date(Date.now() + DAY_MS).toISOString(), newUser: false };
      },
    });
    expect((await ensureSession(deps)).status).toBe('failed');
    expect(getSessionToken()).toBeNull();

    fail = false;
    expect(await ensureSession(deps)).toEqual({ status: 'ready', reused: false, newUser: false });
    expect(deps.codes).toBe(2);
    expect(getSessionToken()).toBe('t-code-2');
  });

  it('동시에 여러 번 불려도 교환은 한 번만 한다', async () => {
    const deps = okDeps();
    const [a, b, c] = await Promise.all([ensureSession(deps), ensureSession(deps), ensureSession(deps)]);
    expect(deps.exchanges).toEqual(['code-1']);
    expect(a).toEqual(b);
    expect(b).toEqual(c);
  });

  it('clearSession 뒤에는 저장값도 없어져 다음에 새로 교환한다 (탈퇴 뒤 새 사용자)', async () => {
    const deps = okDeps();
    await ensureSession(deps);
    clearSession();
    expect(getSessionToken()).toBeNull();
    expect(readStoredSession()).toBeNull();

    await ensureSession(deps);
    expect(deps.exchanges).toEqual(['code-1', 'code-2']);
  });

  describe('가짜 모듈 (서버 FakeTossUserClient 규칙)', () => {
    beforeEach(() => {
      fakeLatencyMs.value = 0;
      fakeState.reset();
      fakeSessionStats.exchanges = 0;
      resetFakeAnonKey();
    });

    it('가짜 인증 코드는 fake:<anonKey>#… 이고 anonKey 는 기기에 남아 매번 같다', async () => {
      const first = await createFakeAuthCode();
      const second = await createFakeAuthCode();
      expect(first).toMatch(/^fake:local-[^#]+#.+$/);
      expect(first).not.toBe(second);
      expect(first.split('#')[0]).toBe(second.split('#')[0]);
    });

    it('가짜 교환은 올바른 코드에 토큰을, 다른 형식에는 401 을 준다', async () => {
      const issued = await fakeCreateSession(await createFakeAuthCode());
      expect(issued.token).toMatch(/^fake-token-/);
      expect(Date.parse(issued.expiresAt)).toBeGreaterThan(Date.now());
      expect(fakeSessionStats.exchanges).toBe(1);

      await expect(fakeCreateSession('not-a-fake-code')).rejects.toMatchObject({ status: 401 });
      await expect(fakeCreateSession('fake:#x')).rejects.toMatchObject({ status: 401 });
    });

    it('가짜 모듈 둘을 ensureSession 에 끼우면 성공하고, failAll 이면 실패한다', async () => {
      const deps: SessionDeps = { createAuthCode: () => createFakeAuthCode(), exchange: fakeCreateSession };
      expect((await ensureSession(deps)).status).toBe('ready');

      clearSession();
      fakeState.reset({ failAll: true });
      expect(await ensureSession(deps)).toEqual({ status: 'failed', message: sessionMessages.failed });
    });
  });
});
