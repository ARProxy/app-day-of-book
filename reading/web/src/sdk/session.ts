// 세션 인증 코드 어댑터. 화면·api 는 SDK 패키지를 직접 import 하지 않고 이 파일만 쓴다 (frontend-stack.md 5절 SDK 어댑터 원칙).
//
// 근거 (SDK 3.11.0 `dist/index.d.ts` `User.createAnonymousKeyAuthCode`, 2026-11-26 확인):
// - "익명 사용자 키를 받기 위한 일회용 인증 코드를 발급해요. 반환된 `code`를 파트너사 서버로 보내 교환하면 `hash`를 받을 수 있어요.
//    코드는 일회용이며 `expiresIn`(초) 안에 써야 해요." 응답 `{ code: string; expiresIn: number }`.
// - 공식 문서: https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user (frontend-stack.md 2절, 2026-11-24 확인).
//   로그인·동의 없이 발급된다. 토스 앱 밖에서 부르면 실패한다 → api/session.ts 가 "잠시 후 다시" 로 바꾼다.
// - 타입 정의에 `isSupported` 가 없어 지원 여부를 미리 확인하지 못한다 (확인 못함). 실패는 예외로만 안다.

export async function createAuthCodeWithSdk(): Promise<string> {
  const sdk = await import('@apps-in-toss/web-framework');
  const result = await sdk.User.createAnonymousKeyAuthCode();
  if (!result || typeof result.code !== 'string' || result.code.length === 0) {
    throw new Error('인증 코드가 비어 있습니다.');
  }
  return result.code;
}
