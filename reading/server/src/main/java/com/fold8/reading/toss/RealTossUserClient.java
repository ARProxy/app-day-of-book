package com.fold8.reading.toss;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fold8.reading.common.UpstreamException;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.Map;

/**
 * 앱인토스 서버 API로 일회용 인증 코드를 anonKey로 바꾸는 실제 구현.
 * <p>
 * {@code POST {baseUrl}/api-partner/v1/apps-in-toss/users/anon-key/exchange}, 요청 {@code {code}}, 응답
 * {@code {resultType, success:{anonKey}, error:{errorCode, reason, data}}}
 * (확인: https://developers-apps-in-toss.toss.im/api/user-key , 2026-11-27). 비즈니스 오류는 HTTP 200에 {@code resultType != SUCCESS}로 온다.
 * <ul>
 * <li>{@code SUCCESS} + anonKey → 반환</li>
 * <li>errorCode {@code 4011}(코드 무효·만료·재사용) → {@link TossAuthException} → 401</li>
 * <li>errorCode {@code 4095}(분당 3,000회 한도) · 연결 실패 · 시간 초과 → {@link TossUnavailableException} → 503 (+ Retry-After)</li>
 * <li>그 밖(알 수 없는 errorCode, 본문 없음·형식 다름, HTTP 400 검증 실패, 5xx) → {@link UpstreamException} → 502</li>
 * </ul>
 * mTLS 인증서·주소·제한 시간은 {@link TossClientConfiguration}이 {@link RestClient}에 미리 넣어 준다. 이 클래스는 HTTP 모양과 응답 해석만 맡아
 * 가짜 서버({@code MockRestServiceServer})로 시험할 수 있다. 인증 코드와 anonKey 값은 로그에 남기지 않는다.
 */
public class RealTossUserClient implements TossUserClient {

	private static final Logger log = LoggerFactory.getLogger(RealTossUserClient.class);

	public static final String EXCHANGE_PATH = "/api-partner/v1/apps-in-toss/users/anon-key/exchange";

	public static final String RESULT_SUCCESS = "SUCCESS";

	/** 익명 사용자 인증 코드가 유효하지 않음 (틀림·5분 만료·이미 사용) */
	public static final String INVALID_CODE = "4011";

	/** 미니앱별 요청 한도 초과. {@code error.data.retryAfterSeconds}가 함께 온다 */
	public static final String RATE_LIMITED = "4095";

	private final RestClient restClient;

	public RealTossUserClient(RestClient restClient) {
		this.restClient = restClient;
	}

	@Override
	public String exchangeAnonKey(String authCode) {
		if (authCode == null || authCode.isBlank()) {
			// 토스를 부르지 않고 바로 거절한다 (호출 한도 절약).
			throw new TossAuthException(INVALID_CODE, "인증 코드가 비어 있습니다.");
		}
		try {
			return restClient.post()
					.uri(EXCHANGE_PATH)
					.contentType(MediaType.APPLICATION_JSON)
					.accept(MediaType.APPLICATION_JSON)
					.body(new ExchangeRequest(authCode))
					.exchange((request, response) -> interpret(response.getStatusCode(), readBody(response)));
		}
		catch (ResourceAccessException e) {
			// 연결 거부, DNS 실패, 시간 초과, TLS 핸드셰이크 실패(인증서 문제 포함)가 여기로 온다.
			log.warn("토스 anonKey 교환: 서버에 닿지 못했습니다: {}", e.getMessage());
			throw new TossUnavailableException("토스 서버에 연결하지 못했습니다.", e);
		}
	}

	private @Nullable ExchangeResponse readBody(RestClient.RequestHeadersSpec.ConvertibleClientHttpResponse response) {
		try {
			return response.bodyTo(ExchangeResponse.class);
		}
		catch (RestClientException e) {
			// JSON이 아닌 본문(프록시의 HTML 오류 페이지 등). 상태 코드와 함께 아래에서 502로 바꾼다.
			log.warn("토스 anonKey 교환: 응답 본문을 읽을 수 없습니다: {}", e.getMessage());
			return null;
		}
	}

	private String interpret(HttpStatusCode status, @Nullable ExchangeResponse body) {
		if (body == null) {
			throw new UpstreamException("토스 응답을 읽을 수 없습니다 (HTTP " + status.value() + ").");
		}
		if (status.is2xxSuccessful() && RESULT_SUCCESS.equals(body.resultType())) {
			String anonKey = body.success() != null ? body.success().anonKey() : null;
			if (anonKey == null || anonKey.isBlank()) {
				throw new UpstreamException("토스가 anonKey 없이 성공을 돌려줬습니다.");
			}
			return anonKey;
		}
		ExchangeResponse.Error error = body.error();
		String errorCode = error != null ? error.errorCode() : null;
		if (INVALID_CODE.equals(errorCode)) {
			throw new TossAuthException(errorCode, "인증 코드가 올바르지 않거나 만료됐습니다.");
		}
		if (RATE_LIMITED.equals(errorCode)) {
			Integer retryAfter = error.retryAfterSeconds();
			log.warn("토스 anonKey 교환: 요청 한도 초과 (retryAfterSeconds={})", retryAfter);
			throw new TossUnavailableException("토스 요청 한도를 넘었습니다.", retryAfter);
		}
		log.warn("토스 anonKey 교환 실패: http={} resultType={} errorCode={} reason={}", status.value(), body.resultType(),
				errorCode, error != null ? error.reason() : null);
		throw new UpstreamException("토스 anonKey 교환에 실패했습니다 (HTTP " + status.value() + ", resultType="
				+ body.resultType() + ", errorCode=" + errorCode + ").");
	}

	/** 요청 본문. {@code code}는 SDK {@code createAnonymousKeyAuthCode()}가 준 일회용 코드. */
	record ExchangeRequest(String code) {
	}

	/** 공통 응답 틀 (https://developers-apps-in-toss.toss.im/api/response-format). 모르는 필드는 무시한다. */
	@JsonIgnoreProperties(ignoreUnknown = true)
	record ExchangeResponse(@Nullable String resultType, @Nullable Success success, @Nullable Error error) {

		@JsonIgnoreProperties(ignoreUnknown = true)
		record Success(@Nullable String anonKey) {
		}

		@JsonIgnoreProperties(ignoreUnknown = true)
		record Error(@Nullable String errorCode, @Nullable String reason, @Nullable Map<String, Object> data) {

			/** 한도 초과(4095)일 때 {@code data.retryAfterSeconds}. 숫자가 아니거나 없으면 null. */
			@Nullable Integer retryAfterSeconds() {
				if (data == null) {
					return null;
				}
				Object value = data.get("retryAfterSeconds");
				if (value instanceof Number number) {
					return number.intValue();
				}
				if (value instanceof String text) {
					try {
						return Integer.valueOf(text.trim());
					}
					catch (NumberFormatException ignored) {
						return null;
					}
				}
				return null;
			}

		}

	}

}
