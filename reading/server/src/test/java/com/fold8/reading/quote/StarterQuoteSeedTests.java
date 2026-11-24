package com.fold8.reading.quote;

import com.fold8.reading.FixedClockTestConfiguration;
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
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * D-I9: V3__starter_quotes.sql이 적재한 시작 묶음. 다른 테스트가 starter_quotes를 비우거나 행을 더해도 끝나면 원래대로
 * 되돌리므로(HomeApiTests, ReviewApiTests, SchemaIntegrationTests), 여기서는 표 전체를 검사한다.
 */
@Import({ TestcontainersConfiguration.class, FixedClockTestConfiguration.class })
@SpringBootTest
@AutoConfigureMockMvc
class StarterQuoteSeedTests {

	/** r4-quote-capture.md 3.4절의 만료 저작자 중 V3가 쓴 저자. 보호 중인 저자(백석, 박목월, 김수영, 서정주 등)가 섞이면 실패한다. */
	static final Set<String> SEEDED_AUTHORS = Set.of("김소월", "한용운", "윤동주", "이상", "정지용", "이효석");

	/** 죽음·질병을 직접 묘사한 문장 제외(backend-design.md 9절). 거친 금지어 검사라 통과가 곧 적합은 아니고, 걸리면 반드시 부적합이다. */
	static final List<String> FORBIDDEN = List.of("죽", "주검", "시체", "송장", "무덤", "장례", "임종", "병들", "병상", "앓");

	static final int SEED_COUNT = 20;

	@Autowired
	MockMvc mvc;

	@Autowired
	JsonMapper json;

	@Autowired
	StarterQuoteRepository starterQuotes;

	@Test
	void 마이그레이션이_만료_저작자의_문장_20개를_출처와_함께_적재한다() {
		List<StarterQuote> all = starterQuotes.findAll();
		assertThat(all).hasSizeGreaterThanOrEqualTo(SEED_COUNT);
		for (StarterQuote starter : all) {
			assertThat(starter.getText()).as("text #%d", starter.getId()).isNotBlank();
			assertThat(starter.getText().length()).as("length #%d", starter.getId()).isLessThanOrEqualTo(200);
			assertThat(starter.getAuthor()).as("author #%d", starter.getId()).isIn(SEEDED_AUTHORS);
			assertThat(starter.getWork()).as("work #%d", starter.getId()).isNotBlank();
			assertThat(starter.getSourceNote()).as("source_note #%d", starter.getId()).contains("사망 ").contains("2026-11-25");
		}
		// 같은 문장이 두 번 들어가지 않았다.
		assertThat(all.stream().map(StarterQuote::getText).distinct().count()).isEqualTo(all.size());
	}

	@Test
	void 죽음_질병을_직접_묘사한_문장이_없다() {
		for (StarterQuote starter : starterQuotes.findAll()) {
			for (String word : FORBIDDEN) {
				assertThat(starter.getText()).as("#%d %s", starter.getId(), starter.getWork()).doesNotContain(word);
			}
		}
	}

	@Test
	void 새_사용자의_api_starter가_적재된_문장을_돌려준다() throws Exception {
		String anonKey = "anon-" + UUID.randomUUID();
		MvcResult session = mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.andExpect(status().isCreated())
				.andReturn();
		String token = read(session).get("token").asString();

		MvcResult result = mvc.perform(get("/api/starter").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.date").value("2026-11-24"))
				.andExpect(jsonPath("$.starter.id").exists())
				.andExpect(jsonPath("$.starter.text").isNotEmpty())
				.andExpect(jsonPath("$.starter.author").isNotEmpty())
				.andExpect(jsonPath("$.starter.work").isNotEmpty())
				.andExpect(jsonPath("$.starter.question").value(org.hamcrest.Matchers.endsWith("?")))
				.andReturn();
		JsonNode starter = read(result).get("starter");
		StarterQuote row = starterQuotes.findById(starter.get("id").asLong()).orElseThrow();
		assertThat(starter.get("text").asString()).isEqualTo(row.getText());
		assertThat(row.getAuthor()).isIn(SEEDED_AUTHORS);

		// 글귀가 없는 새 사용자의 오늘 카드도 NONE이 아니라 STARTER다.
		mvc.perform(get("/api/today").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.kind").value("STARTER"))
				.andExpect(jsonPath("$.starter.id").value(row.getId()));
	}

	private JsonNode read(MvcResult result) throws Exception {
		return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

}
