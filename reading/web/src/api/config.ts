// 빌드 환경 변수를 읽는 유일한 곳. 코드에 주소·키를 넣지 않는다 (frontend-stack.md 5절).
// client.ts 와 session.ts 가 함께 쓰므로 둘 밖에 둔다 (client → session 방향으로만 import 하기 위해).

export type ApiMode = 'fake' | 'server';

/**
 * ┌─ 가짜 ↔ 실제 서버를 바꾸는 지점 ─────────────────────────────────────────────┐
 * │ VITE_API_BASE_URL 이 비어 있거나 VITE_API_MODE=fake 이면 src/fake/ 의 가짜 데이터, │
 * │ 아니면 fetch 로 실제 서버(reading/server)를 부른다.                              │
 * └──────────────────────────────────────────────────────────────────────────────┘
 */
export function resolveApiMode(env: ImportMetaEnv = import.meta.env): ApiMode {
  if (env.VITE_API_MODE === 'fake') return 'fake';
  if (env.VITE_API_MODE === 'server') return 'server';
  return env.VITE_API_BASE_URL ? 'server' : 'fake';
}

/** 서버 주소. 끝의 `/` 는 뗀다 */
export function apiBaseUrl(env: ImportMetaEnv = import.meta.env): string {
  return (env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
}

/**
 * 세션 인증 코드를 어디서 받는가.
 * - `sdk`: 토스 앱 안. `User.createAnonymousKeyAuthCode()` (src/sdk/session.ts)
 * - `fake`: 토스 앱 밖(Mac 브라우저 + 로컬 서버). 서버의 FakeTossUserClient 규칙 `fake:<anonKey>#<아무 값>` 으로 코드를 만든다 (src/fake/fakeSession.ts)
 * 비어 있으면 가짜 데이터 모드에서는 `fake`, 서버 모드에서는 `sdk`.
 */
export type AuthCodeSource = 'sdk' | 'fake';

export function resolveAuthCodeSource(env: ImportMetaEnv = import.meta.env): AuthCodeSource {
  if (env.VITE_AUTH_CODE_SOURCE === 'fake') return 'fake';
  if (env.VITE_AUTH_CODE_SOURCE === 'sdk') return 'sdk';
  return resolveApiMode(env) === 'fake' ? 'fake' : 'sdk';
}
