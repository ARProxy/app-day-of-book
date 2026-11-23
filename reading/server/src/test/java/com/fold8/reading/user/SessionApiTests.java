package com.fold8.reading.user;

import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.toss.FakeTossUserClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasLength;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** POST /api/session과 Bearer 인증 필터. 가짜 TossUserClient + 실제 MySQL. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class SessionApiTests {

	@Autowired
	MockMvc mvc;

	@Autowired
	JsonMapper json;

	@Autowired
	UserRepository users;

	@Autowired
	SessionRepository sessions;

	private static String newAnonKey() {
		return "anon-" + UUID.randomUUID();
	}

	private JsonNode createSession(String anonKey) throws Exception {
		MvcResult result = mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.andExpect(status().isCreated())
				.andReturn();
		return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

	@Test
	void 인증_코드로_세션을_만들면_토큰과_30일_만료가_온다() throws Exception {
		Instant before = Instant.now();
		JsonNode body = createSession(newAnonKey());

		assertThat(body.get("token").asString()).hasSize(43);
		assertThat(body.get("newUser").asBoolean()).isTrue();
		Instant expiresAt = Instant.parse(body.get("expiresAt").asString());
		assertThat(expiresAt).isBetween(before.plus(30, ChronoUnit.DAYS).minusSeconds(60),
				Instant.now().plus(30, ChronoUnit.DAYS).plusSeconds(60));
	}

	@Test
	void DB에는_토큰_원문이_아니라_해시만_남는다() throws Exception {
		String anonKey = newAnonKey();
		String token = createSession(anonKey).get("token").asString();

		Long userId = users.findByAnonKey(anonKey).orElseThrow().getId();
		assertThat(sessions.findByTokenHash(token)).isEmpty();
		Session session = sessions.findByTokenHash(SessionTokens.hash(token)).orElseThrow();
		assertThat(session.getTokenHash()).hasSize(64).doesNotContain(token);
		assertThat(sessions.findActiveByTokenHash(SessionTokens.hash(token), Instant.now()).orElseThrow().getUser().getId())
				.isEqualTo(userId);
	}

	@Test
	void 같은_anonKey로_두_번_오면_같은_사용자이고_두_번째는_newUser가_아니다() throws Exception {
		String anonKey = newAnonKey();
		JsonNode first = createSession(anonKey);
		JsonNode second = createSession(anonKey);

		assertThat(first.get("newUser").asBoolean()).isTrue();
		assertThat(second.get("newUser").asBoolean()).isFalse();
		assertThat(first.get("token").asString()).isNotEqualTo(second.get("token").asString());
		assertThat(users.findByAnonKey(anonKey)).isPresent();
		assertThat(users.findAll().stream().filter(u -> u.getAnonKey().equals(anonKey)).count()).isEqualTo(1);

		// 두 토큰 모두 같은 사용자로 인증된다.
		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + first.get("token").asString()))
				.andExpect(status().isOk());
		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + second.get("token").asString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.notifyAgreed").value(false))
				.andExpect(jsonPath("$.onboarded").value(false))
				.andExpect(jsonPath("$.anonKey").doesNotExist());
	}

	@Test
	void 틀린_인증_코드는_401() throws Exception {
		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"authCode\":\"nope\"}"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("INVALID_AUTH_CODE"));
	}

	@Test
	void 인증_코드는_한_번만_쓸_수_있다() throws Exception {
		String code = FakeTossUserClient.authCodeFor(newAnonKey());
		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"authCode\":\"" + code + "\"}"))
				.andExpect(status().isCreated());
		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"authCode\":\"" + code + "\"}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void 빈_요청은_400() throws Exception {
		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"authCode\":\"\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("not json"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void 토큰이_없으면_401() throws Exception {
		mvc.perform(get("/api/me"))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, "Bearer"))
				.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Basic abc"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void 위조_토큰은_401() throws Exception {
		String real = createSession(newAnonKey()).get("token").asString();
		String forged = real.substring(0, real.length() - 1) + (real.endsWith("A") ? "B" : "A");

		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + forged))
				.andExpect(status().isUnauthorized());
		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + SessionTokens.hash(real)))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void 만료된_토큰은_401() throws Exception {
		User user = users.save(new User(newAnonKey()));
		String token = SessionTokens.newToken();
		sessions.save(new Session(user, SessionTokens.hash(token), Instant.now().minusSeconds(1)));

		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isUnauthorized());

		// 만료 전이면 통과한다.
		String live = SessionTokens.newToken();
		sessions.save(new Session(user, SessionTokens.hash(live), Instant.now().plusSeconds(60)));
		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + live))
				.andExpect(status().isOk());
	}

	@Test
	void 세션_만들기와_헬스_체크는_토큰_없이_된다() throws Exception {
		mvc.perform(get("/actuator/health")).andExpect(status().isOk());
		// 다른 actuator 경로는 노출하지 않으므로 인증 필터에서 막힌다.
		mvc.perform(get("/actuator/info")).andExpect(status().isUnauthorized());
		// GET /api/session은 제외 대상이 아니다.
		mvc.perform(get("/api/session")).andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_토큰은_43자_base64url이다() throws Exception {
		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(newAnonKey()) + "\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.token", hasLength(43)))
				.andExpect(jsonPath("$.token").value(org.hamcrest.Matchers.matchesRegex("[A-Za-z0-9_-]{43}")));
	}

}
