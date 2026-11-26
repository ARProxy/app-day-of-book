package com.fold8.reading.toss;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * {@code app.toss.*}. 앱인토스 서버 API 연결 설정 (reading/tech/toss-connect.md).
 *
 * @param userClient {@code fake}(기본) | {@code real}. 어느 구현을 쓸지는 {@link TossClientConfiguration}의 조건이 읽는다
 * @param baseUrl 서버 API 주소. 기본 {@code https://apps-in-toss-api.toss.im} (확인:
 * https://developers-apps-in-toss.toss.im/documentation/integration/server-api , 2026-11-27). 테스트에서는 가짜 서버 주소로 바꾼다
 * @param sslBundle mTLS 인증서를 담은 Spring SSL Bundle 이름({@code spring.ssl.bundle.pem.<이름>.*}). {@code real}일 때 필수
 * @param connectTimeout 연결 제한 시간. 기본 3초
 * @param readTimeout 응답 대기 제한 시간. 기본 5초 (세션 발급은 사용자가 화면에서 기다리는 요청이라 짧게 끊는다)
 */
@ConfigurationProperties(prefix = "app.toss")
public record TossProperties(String userClient, String baseUrl, String sslBundle, Duration connectTimeout,
		Duration readTimeout) {

	public static final String DEFAULT_BASE_URL = "https://apps-in-toss-api.toss.im";

	public TossProperties {
		if (userClient == null || userClient.isBlank()) {
			userClient = "fake";
		}
		if (baseUrl == null || baseUrl.isBlank()) {
			baseUrl = DEFAULT_BASE_URL;
		}
		if (connectTimeout == null) {
			connectTimeout = Duration.ofSeconds(3);
		}
		if (readTimeout == null) {
			readTimeout = Duration.ofSeconds(5);
		}
	}

}
