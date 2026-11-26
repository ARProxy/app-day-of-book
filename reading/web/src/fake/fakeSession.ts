// 토스 앱 밖(Mac 브라우저·테스트)에서 쓰는 가짜 인증 코드. 서버 `FakeTossUserClient` 규칙과 같다:
//   `fake:<anonKey>#<아무 값>` → anonKey. 같은 코드는 한 번만 쓸 수 있어 `#` 뒤를 매번 다르게 만든다.
// anonKey 는 기기에 하나를 만들어 두고 재사용한다 → 로컬 서버(`app.toss.user-client=fake`)에 붙이면 새로 고쳐도 같은 사용자다.
// 실제 토스 앱 안에서는 쓰지 않는다 (src/sdk/session.ts 가 SDK 를 부른다).

const ANON_KEY_STORAGE = 'sentence-diary.fake-anon-key';
export const FAKE_AUTH_CODE_PREFIX = 'fake:';

function randomPart(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** 기기에 저장된 가짜 anonKey. 없으면 만든다 */
export function fakeAnonKey(): string {
  const store = storage();
  const existing = store?.getItem(ANON_KEY_STORAGE);
  if (existing) return existing;
  const created = `local-${randomPart()}`;
  store?.setItem(ANON_KEY_STORAGE, created);
  return created;
}

export function createFakeAuthCode(anonKey: string = fakeAnonKey()): Promise<string> {
  return Promise.resolve(`${FAKE_AUTH_CODE_PREFIX}${anonKey}#${randomPart()}`);
}

/** 테스트·탈퇴 확인용: 다음 교환에서 새 anonKey 를 만든다 */
export function resetFakeAnonKey(): void {
  storage()?.removeItem(ANON_KEY_STORAGE);
}
