package com.fold8.reading.user;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * 세션 토큰 생성과 해시. 토큰은 무작위 32바이트를 base64url로 적은 43자 문자열이고,
 * DB에는 SHA-256 16진수 64자({@code sessions.token_hash CHAR(64)})만 저장한다.
 */
final class SessionTokens {

	private static final SecureRandom RANDOM = new SecureRandom();

	private SessionTokens() {
	}

	static String newToken() {
		byte[] bytes = new byte[32];
		RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	static String hash(String token) {
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			return HexFormat.of().formatHex(digest.digest(token.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException("SHA-256을 쓸 수 없습니다", e);
		}
	}

}
