package com.fold8.reading.toss;

import com.fold8.reading.common.ApiExceptionHandler;
import com.fold8.reading.user.SessionController;
import com.fold8.reading.user.SessionService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 토스 연결 실패·한도 초과가 {@code POST /api/session}에서 503 {@code TOSS_UNAVAILABLE}로 나가는지. Spring 컨텍스트 없이
 * 컨트롤러 + 예외 핸들러만 올린다 (SessionService는 TossUserClient를 가장 먼저 부르므로 나머지 의존성은 쓰이지 않는다).
 */
class TossUnavailableResponseTests {

	private MockMvc mvcWith(TossUserClient tossUserClient) {
		SessionService service = new SessionService(tossUserClient, null, null, null, null);
		return MockMvcBuilders.standaloneSetup(new SessionController(service))
				.setControllerAdvice(new ApiExceptionHandler())
				.build();
	}

	@Test
	void 한도_초과는_503과_Retry_After() throws Exception {
		MockMvc mvc = mvcWith(code -> {
			throw new TossUnavailableException("토스 요청 한도를 넘었습니다.", 20);
		});

		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"authCode\":\"c\"}"))
				.andExpect(status().isServiceUnavailable())
				.andExpect(header().string(HttpHeaders.RETRY_AFTER, "20"))
				.andExpect(jsonPath("$.code").value("TOSS_UNAVAILABLE"));
	}

	@Test
	void 연결_실패는_503이고_Retry_After가_없다() throws Exception {
		MockMvc mvc = mvcWith(code -> {
			throw new TossUnavailableException("토스 서버에 연결하지 못했습니다.", new RuntimeException("timeout"));
		});

		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"authCode\":\"c\"}"))
				.andExpect(status().isServiceUnavailable())
				.andExpect(header().doesNotExist(HttpHeaders.RETRY_AFTER))
				.andExpect(jsonPath("$.code").value("TOSS_UNAVAILABLE"));
	}

	@Test
	void 코드_무효는_여전히_401() throws Exception {
		MockMvc mvc = mvcWith(code -> {
			throw new TossAuthException(RealTossUserClient.INVALID_CODE, "인증 코드가 올바르지 않습니다.");
		});

		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"authCode\":\"c\"}"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("INVALID_AUTH_CODE"));
	}

}
