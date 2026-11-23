package com.fold8.reading.toss;

import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 테스트·로컬용 가짜. 토스 서버를 부르지 않는다.
 * <p>
 * 규칙: 인증 코드 {@code fake:<anonKey>#<아무 문자열>} → {@code <anonKey>} (예: {@code fake:user-1#a1} → {@code user-1}).
 * {@code #} 뒤는 코드를 매번 다르게 만들기 위한 값이고 anonKey에는 들어가지 않는다.
 * 실제 API처럼 같은 코드는 한 번만 쓸 수 있고, 다른 형식은 {@code 4011}(코드 무효)로 거절한다.
 * 미니앱 쪽 가짜 데이터 모듈도 같은 규칙으로 코드를 만들면 서버와 바로 맞물린다.
 */
public class FakeTossUserClient implements TossUserClient {

	public static final String PREFIX = "fake:";

	public static final String INVALID_CODE = "4011";

	private final Set<String> usedCodes = ConcurrentHashMap.newKeySet();

	/** 테스트에서 쓸 인증 코드를 만든다. 부를 때마다 다른 코드가 나오지만 anonKey는 같다. */
	public static String authCodeFor(String anonKey) {
		return PREFIX + anonKey + "#" + UUID.randomUUID();
	}

	@Override
	public String exchangeAnonKey(String authCode) {
		if (authCode == null || !authCode.startsWith(PREFIX) || authCode.length() == PREFIX.length()) {
			throw new TossAuthException(INVALID_CODE, "인증 코드가 올바르지 않습니다.");
		}
		if (!usedCodes.add(authCode)) {
			throw new TossAuthException(INVALID_CODE, "이미 사용한 인증 코드입니다.");
		}
		String body = authCode.substring(PREFIX.length());
		int hash = body.indexOf('#');
		String anonKey = hash < 0 ? body : body.substring(0, hash);
		if (anonKey.isBlank()) {
			throw new TossAuthException(INVALID_CODE, "인증 코드가 올바르지 않습니다.");
		}
		return anonKey;
	}

}
