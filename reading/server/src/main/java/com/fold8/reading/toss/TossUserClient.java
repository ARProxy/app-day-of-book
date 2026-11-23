package com.fold8.reading.toss;

/**
 * 앱인토스 사용자 식별 API. 미니앱이 SDK {@code createAnonymousKeyAuthCode}로 받은 일회용 코드를 anonKey로 교환한다.
 * 실제 구현은 mTLS로 {@code POST /api-partner/v1/apps-in-toss/users/anon-key/exchange}를 부른다
 * (https://developers-apps-in-toss.toss.im/api/en/user-key , 2026-11-24 확인). 키·인증서가 생기기 전까지는 가짜 구현만 있다.
 */
public interface TossUserClient {

	/**
	 * @param authCode SDK가 발급한 일회용 인증 코드 (5분, 1회)
	 * @return 같은 미니앱 안에서 같은 사용자에게 항상 같은 anonKey
	 * @throws TossAuthException 코드가 틀리거나 만료됐거나 이미 썼을 때, 또는 토스 API가 실패를 돌려줄 때
	 */
	String exchangeAnonKey(String authCode);

}
