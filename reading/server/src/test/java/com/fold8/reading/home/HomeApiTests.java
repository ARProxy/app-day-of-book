package com.fold8.reading.home;

import com.fold8.reading.FixedClockTestConfiguration;
import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.book.Book;
import com.fold8.reading.book.BookRepository;
import com.fold8.reading.book.BookSource;
import com.fold8.reading.common.KoreaTime;
import com.fold8.reading.quote.InputType;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuoteRepository;
import com.fold8.reading.quote.StarterQuote;
import com.fold8.reading.quote.StarterQuoteRepository;
import com.fold8.reading.reflection.Reflection;
import com.fold8.reading.reflection.ReflectionRepository;
import com.fold8.reading.toss.FakeTossUserClient;
import com.fold8.reading.user.User;
import com.fold8.reading.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** D-I4b: GET /api/home (D1), GET /api/starter (A1·A2). 시계는 2026-11-24 12:00 KST로 고정. */
@Import({ TestcontainersConfiguration.class, FixedClockTestConfiguration.class })
@SpringBootTest
@AutoConfigureMockMvc
class HomeApiTests {

	@Autowired
	MockMvc mvc;

	@Autowired
	JsonMapper json;

	@Autowired
	UserRepository users;

	@Autowired
	BookRepository books;

	@Autowired
	QuoteRepository quotes;

	@Autowired
	ReflectionRepository reflections;

	@Autowired
	StarterQuoteRepository starterQuotes;

	@Autowired
	Clock clock;

	private record Account(String token, User user) {
	}

	private Account signUp() throws Exception {
		String anonKey = "anon-" + UUID.randomUUID();
		MvcResult result = mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.andExpect(status().isCreated())
				.andReturn();
		String token = json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8)).get("token").asString();
		return new Account(token, users.findByAnonKey(anonKey).orElseThrow());
	}

	private MockHttpServletRequestBuilder authed(MockHttpServletRequestBuilder request, Account account) {
		return request.header(HttpHeaders.AUTHORIZATION, "Bearer " + account.token());
	}

	private LocalDate today() {
		return KoreaTime.today(clock);
	}

	private JsonNode read(MvcResult result) throws Exception {
		return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

	// ---- GET /api/home ----

	@Test
	void 홈은_오늘의_문장_최근_문장_5개_알림_상태를_한_번에_준다() throws Exception {
		Account me = signUp();
		Book book = books.save(new Book(null, "님의 침묵", "한용운", null, null, BookSource.MANUAL));
		Quote due = quotes.save(new Quote(me.user(), book, "오늘 돌아온 문장", 12, InputType.PHOTO, today().minusDays(2)));
		reflections.save(new Reflection(due, me.user(), "첫 생각", 0));
		reflections.save(new Reflection(due, me.user(), "둘째 생각", 1));
		reflections.save(new Reflection(due, me.user(), "셋째 생각", 2));
		for (int i = 1; i <= 5; i++) {
			quotes.save(new Quote(me.user(), null, "나중 문장 " + i, null, InputType.MANUAL, today().plusDays(i)));
		}
		Quote deleted = quotes.save(new Quote(me.user(), null, "지운 문장", null, InputType.MANUAL, today()));
		deleted.softDelete(clock.instant());
		quotes.save(deleted);
		// 남의 글귀는 안 보인다.
		Account other = signUp();
		quotes.save(new Quote(other.user(), book, "남의 문장", null, InputType.MANUAL, today()));

		MvcResult result = mvc.perform(authed(get("/api/home"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.today.date").value("2026-11-24"))
				.andExpect(jsonPath("$.today.kind").value("QUOTE"))
				.andExpect(jsonPath("$.today.quote.id").value(due.getId()))
				.andExpect(jsonPath("$.today.quote.book.title").value("님의 침묵"))
				.andExpect(jsonPath("$.recentQuotes.length()").value(HomeService.RECENT_LIMIT))
				.andExpect(jsonPath("$.recentQuotes[0].text").value("나중 문장 5"))
				.andExpect(jsonPath("$.recentQuotes[0].reflectionCount").value(0))
				.andExpect(jsonPath("$.recentQuotes[0].nextReviewAt").value(today().plusDays(5).toString()))
				.andExpect(jsonPath("$.recentQuotes[0].book").doesNotExist())
				.andExpect(jsonPath("$.recentQuotes[0].createdAt").exists())
				.andExpect(jsonPath("$.recentQuotes[4].text").value("나중 문장 1"))
				.andExpect(jsonPath("$.notification.notifyTime").doesNotExist())
				.andExpect(jsonPath("$.notification.notifyAgreed").value(false))
				.andReturn();
		// 6번째(가장 오래된 due)는 목록 밖, 지운 문장과 남의 문장은 어디에도 없다.
		java.util.List<String> texts = new java.util.ArrayList<>();
		for (JsonNode node : read(result).get("recentQuotes")) {
			texts.add(node.get("text").asString());
		}
		assertThat(texts).doesNotContain("오늘 돌아온 문장", "지운 문장", "남의 문장");

		// 글귀를 하나 지우면 due가 목록에 들어오고 생각 수 3개가 붙는다.
		Quote last = quotes.findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(me.user().getId()).getFirst();
		last.softDelete(clock.instant());
		quotes.save(last);
		mvc.perform(authed(get("/api/home"), me))
				.andExpect(jsonPath("$.recentQuotes.length()").value(HomeService.RECENT_LIMIT))
				.andExpect(jsonPath("$.recentQuotes[4].id").value(due.getId()))
				.andExpect(jsonPath("$.recentQuotes[4].book.title").value("님의 침묵"))
				.andExpect(jsonPath("$.recentQuotes[4].reflectionCount").value(3));

		// 알림을 켜면 홈의 알림 상태가 바뀐다 (찜하기 배너 분기).
		mvc.perform(authed(put("/api/settings/notification"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"enabled\":true,\"notifyTime\":\"07:30\"}")).andExpect(status().isOk());
		mvc.perform(authed(get("/api/home"), me))
				.andExpect(jsonPath("$.notification.notifyTime").value("07:30:00"))
				.andExpect(jsonPath("$.notification.notifyAgreed").value(true));
	}

	@Test
	void 글귀가_없는_새_사용자의_홈은_빈_목록이고_오늘_카드는_시작_묶음이나_NONE이다() throws Exception {
		Account me = signUp();

		MvcResult result = mvc.perform(authed(get("/api/home"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.recentQuotes.length()").value(0))
				.andExpect(jsonPath("$.today.quote").doesNotExist())
				.andReturn();
		String kind = read(result).get("today").get("kind").asString();
		assertThat(kind).isIn("STARTER", "NONE");
	}

	// ---- GET /api/starter ----

	@Test
	void 시작_묶음_문장과_질문을_준다_같은_날은_같은_문장이고_오늘의_문장_STARTER와_같다() throws Exception {
		Account me = signUp();
		// 시험용 행. V3 시드와 같은 선정 기준(죽음·질병 묘사 없음)을 따르고, 끝나면 지워 StarterQuoteSeedTests에 남지 않게 한다.
		StarterQuote starter = starterQuotes.save(new StarterQuote("별 하나에 추억과 별 하나에 사랑과", "윤동주", "별 헤는 밤", "테스트 행"));
		try {
			MvcResult first = mvc.perform(authed(get("/api/starter"), me))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.date").value("2026-11-24"))
					.andExpect(jsonPath("$.starter.id").exists())
					.andExpect(jsonPath("$.starter.text").exists())
					.andExpect(jsonPath("$.starter.author").exists())
					.andExpect(jsonPath("$.starter.question").value(org.hamcrest.Matchers.endsWith("?")))
					.andReturn();
			long id = read(first).get("starter").get("id").asLong();
			assertThat(starterQuotes.findById(id)).isPresent();

			// 같은 날 다시 열어도 같은 문장, 오늘의 문장(STARTER)과도 같다.
			assertThat(read(mvc.perform(authed(get("/api/starter"), me)).andReturn()).get("starter").get("id").asLong()).isEqualTo(id);
			MvcResult today = mvc.perform(authed(get("/api/today"), me))
					.andExpect(jsonPath("$.kind").value("STARTER"))
					.andReturn();
			assertThat(read(today).get("starter").get("id").asLong()).isEqualTo(id);

			// 시작 문장을 내 문장으로 담으면(A3) STARTER 타입으로 저장된다.
			mvc.perform(authed(post("/api/quotes"), me).contentType(MediaType.APPLICATION_JSON)
					.content("{\"text\":\"" + starter.getText() + "\",\"inputType\":\"STARTER\",\"book\":{\"title\":\"별 헤는 밤\",\"author\":\"윤동주\"}}"))
					.andExpect(status().isCreated())
					.andExpect(jsonPath("$.quote.inputType").value("STARTER"))
					.andExpect(jsonPath("$.quote.book.title").value("별 헤는 밤"));
		}
		finally {
			starterQuotes.deleteById(starter.getId());
		}
	}

	@Test
	void 시작_묶음이_비어_있으면_starter는_null이다() throws Exception {
		Account me = signUp();
		// V3 시드를 비우고 검사한 뒤 내용 그대로 되돌린다(id는 새로 붙는다).
		List<StarterQuote> seeded = starterQuotes.findAll();
		starterQuotes.deleteAll();
		try {
			mvc.perform(authed(get("/api/starter"), me))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.date").value("2026-11-24"))
					.andExpect(jsonPath("$.starter").doesNotExist());
		}
		finally {
			starterQuotes.saveAll(seeded.stream()
					.map(s -> new StarterQuote(s.getText(), s.getAuthor(), s.getWork(), s.getSourceNote()))
					.toList());
		}
	}

	@Test
	void 토큰_없이는_401() throws Exception {
		mvc.perform(get("/api/home")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/starter")).andExpect(status().isUnauthorized());
	}

}
