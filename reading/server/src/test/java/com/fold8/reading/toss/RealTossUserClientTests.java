package com.fold8.reading.toss;

import com.fold8.reading.common.UpstreamException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.io.IOException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/**
 * 가짜 토스 서버({@link MockRestServiceServer}) 상대로 요청 모양과 응답 해석을 본다. 실제 네트워크·mTLS는 여기서 다루지 않는다
 * (인증서가 없다). mTLS 자체는 {@link TossClientConfigurationTests}가 번들 주입 지점만 확인한다.
 */
class RealTossUserClientTests {

	private static final String BASE_URL = "https://toss.test";

	private static final String EXCHANGE_URL = BASE_URL + RealTossUserClient.EXCHANGE_PATH;

	private final RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);

	private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

	private final RealTossUserClient client = new RealTossUserClient(builder.build());

	@AfterEach
	void verify() {
		server.verify();
	}

	@Test
	void 성공하면_anonKey를_돌려준다() {
		server.expect(requestTo(EXCHANGE_URL))
				.andExpect(method(HttpMethod.POST))
				.andExpect(header("Content-Type", MediaType.APPLICATION_JSON_VALUE))
				.andExpect(header("Accept", MediaType.APPLICATION_JSON_VALUE))
				.andExpect(content().string("{\"code\":\"one-time-code\"}"))
				.andRespond(withSuccess("{\"resultType\":\"SUCCESS\",\"success\":{\"anonKey\":\"anon-abc\"},\"error\":null}",
						MediaType.APPLICATION_JSON));

		assertThat(client.exchangeAnonKey("one-time-code")).isEqualTo("anon-abc");
	}

	@Test
	void 모르는_필드가_있어도_읽는다() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withSuccess("{\"resultType\":\"SUCCESS\",\"success\":{\"anonKey\":\"anon-x\",\"extra\":1},"
						+ "\"error\":null,\"traceId\":\"t\"}", MediaType.APPLICATION_JSON));

		assertThat(client.exchangeAnonKey("c")).isEqualTo("anon-x");
	}

	@Test
	void errorCode_4011은_코드_무효로_401_예외() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withSuccess("{\"resultType\":\"FAIL\",\"success\":null,\"error\":{\"errorCode\":\"4011\","
						+ "\"reason\":\"익명 사용자 인증 코드가 유효하지 않습니다.\",\"errorType\":1,\"title\":null,\"data\":null}}",
						MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.exchangeAnonKey("used-code")).isInstanceOf(TossAuthException.class)
				.extracting("errorCode").isEqualTo(RealTossUserClient.INVALID_CODE);
	}

	@Test
	void errorCode_4095는_한도_초과로_retryAfter를_담은_503_예외() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withSuccess("{\"resultType\":\"FAIL\",\"success\":null,\"error\":{\"errorCode\":\"4095\","
						+ "\"reason\":\"요청 한도 초과\",\"data\":{\"retryAfterSeconds\":17}}}", MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(TossUnavailableException.class)
				.extracting("retryAfterSeconds").isEqualTo(17);
	}

	@Test
	void 한도_초과인데_retryAfter가_없으면_null() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withSuccess("{\"resultType\":\"FAIL\",\"error\":{\"errorCode\":\"4095\",\"reason\":\"r\"}}",
						MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(TossUnavailableException.class)
				.extracting("retryAfterSeconds").isNull();
	}

	@Test
	void 모르는_errorCode는_502_예외() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withSuccess("{\"resultType\":\"FAIL\",\"error\":{\"errorCode\":\"500\",\"reason\":\"서버 오류\"}}",
						MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(UpstreamException.class)
				.hasMessageContaining("errorCode=500");
	}

	@Test
	void resultType이_SUCCESS가_아니면_error가_비어도_502_예외() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withSuccess("{\"resultType\":\"HTTP_TIMEOUT\",\"success\":null,\"error\":null}",
						MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(UpstreamException.class)
				.hasMessageContaining("HTTP_TIMEOUT");
	}

	@Test
	void SUCCESS인데_anonKey가_없으면_502_예외() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withSuccess("{\"resultType\":\"SUCCESS\",\"success\":{\"anonKey\":\"\"}}", MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(UpstreamException.class);
	}

	@Test
	void HTTP_400_검증_실패는_502_예외() {
		// 요청 모양이 틀렸다는 뜻이라 우리 버그다. 사용자에게 401을 주지 않는다.
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withStatus(HttpStatus.BAD_REQUEST).contentType(MediaType.APPLICATION_JSON)
						.body("{\"resultType\":\"FAIL\",\"error\":{\"errorCode\":\"400\",\"reason\":\"TossApiValidationFail\","
								+ "\"data\":{\"errorDetails\":[{\"field\":\"code\",\"message\":\"필수\",\"rejectedValue\":null}]}}}"));

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(UpstreamException.class)
				.hasMessageContaining("HTTP 400");
	}

	@Test
	void JSON이_아닌_5xx_본문은_502_예외() {
		server.expect(requestTo(EXCHANGE_URL))
				.andRespond(withStatus(HttpStatus.BAD_GATEWAY).contentType(MediaType.TEXT_HTML).body("<html>502</html>"));

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(UpstreamException.class)
				.hasMessageContaining("HTTP 502");
	}

	@Test
	void 연결_실패는_503_예외() {
		server.expect(requestTo(EXCHANGE_URL)).andRespond(request -> {
			throw new IOException("connection refused");
		});

		assertThatThrownBy(() -> client.exchangeAnonKey("c")).isInstanceOf(TossUnavailableException.class)
				.extracting("retryAfterSeconds").isNull();
	}

	@Test
	void 빈_코드는_토스를_부르지_않고_거절() {
		// 기대 요청을 하나도 등록하지 않았으므로, 호출이 나가면 MockRestServiceServer가 예외를 낸다.
		assertThatThrownBy(() -> client.exchangeAnonKey("")).isInstanceOf(TossAuthException.class);
		assertThatThrownBy(() -> client.exchangeAnonKey(null)).isInstanceOf(TossAuthException.class);
	}

}
