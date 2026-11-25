package com.fold8.reading.review;

import com.fold8.reading.FixedClockTestConfiguration;
import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.book.Book;
import com.fold8.reading.book.BookRepository;
import com.fold8.reading.book.BookSource;
import com.fold8.reading.common.KoreaTime;
import com.fold8.reading.quote.FakePromptConfiguration;
import com.fold8.reading.quote.FakePromptGenerator;
import com.fold8.reading.quote.FixedPoolPromptGenerator;
import com.fold8.reading.quote.InputType;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuotePromptRepository;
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
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * GET /api/today, GET /api/quotes/{id}, POST /api/quotes/{id}/reflections, GET /api/quotes/{id}/prompt.
 * 가짜 질문 생성기 + 실제 MySQL. 시계는 {@link Clock#fixed}로 고정해(한국 정오) 자정 경계를 지나는 실행에도 결과가 같다.
 * 날짜는 서버와 같은 규칙(한국 기준 오늘)으로 그 시계에서 계산한다.
 */
@Import({ TestcontainersConfiguration.class, FakePromptConfiguration.class, FixedClockTestConfiguration.class })
@SpringBootTest(properties = "app.prompt.generator=fake")
@AutoConfigureMockMvc
class ReviewApiTests {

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
	QuotePromptRepository quotePrompts;

	@Autowired
	StarterQuoteRepository starterQuotes;

	@Autowired
	ReflectionRepository reflections;

	@Autowired
	FakePromptGenerator fakePrompts;

	@Autowired
	Clock clock;

	/** 세션을 만든 사용자. 토큰과 DB의 User를 함께 든다. */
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

	private Instant now() {
		return clock.instant();
	}

	private Quote quoteDue(Account account, String text, LocalDate nextReviewAt) {
		return quotes.save(new Quote(account.user(), null, text, null, InputType.MANUAL, nextReviewAt));
	}

	private JsonNode read(MvcResult result) throws Exception {
		return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

	@Test
	void 오늘의_문장은_가장_오래_기다린_글귀다() throws Exception {
		Account me = signUp();
		Book book = books.save(new Book(null, "님의 침묵", "한용운", null, null, BookSource.MANUAL));
		quoteDue(me, "내일 문장", today().plusDays(1));
		Quote due = quoteDue(me, "오늘 문장", today());
		Quote late = quotes.save(new Quote(me.user(), book, "사흘 늦은 문장", 12, InputType.PHOTO, today().minusDays(3)));

		mvc.perform(authed(get("/api/today"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.date").value(today().toString()))
				.andExpect(jsonPath("$.date").value("2026-11-24"))
				.andExpect(jsonPath("$.kind").value("QUOTE"))
				.andExpect(jsonPath("$.quote.id").value(late.getId()))
				.andExpect(jsonPath("$.quote.text").value("사흘 늦은 문장"))
				.andExpect(jsonPath("$.quote.page").value(12))
				.andExpect(jsonPath("$.quote.book.title").value("님의 침묵"))
				.andExpect(jsonPath("$.quote.book.author").value("한용운"))
				.andExpect(jsonPath("$.quote.reviewStage").value(0))
				.andExpect(jsonPath("$.quote.reviewCount").value(0))
				.andExpect(jsonPath("$.quote.createdAt").exists())
				.andExpect(jsonPath("$.starter").doesNotExist());

		// 늦은 문장을 마치면 다음 후보(오늘 문장)가 아니라 DONE: 하루 한 문장
		mvc.perform(authed(post("/api/quotes/" + late.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"이별 이야기인 줄 알았는데 희망적이다.\"}"))
				.andExpect(status().isOk());
		mvc.perform(authed(get("/api/today"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.kind").value("DONE"))
				.andExpect(jsonPath("$.quote.id").value(late.getId()))
				.andExpect(jsonPath("$.quote.reviewCount").value(1))
				.andExpect(jsonPath("$.quote.nextReviewAt").value(today().plusDays(3).toString()));
		assertThat(quotes.findById(due.getId()).orElseThrow().getReviewStage()).isZero();
	}

	@Test
	void 돌아올_글귀가_없으면_시작_묶음_문장과_질문을_준다() throws Exception {
		Account me = signUp();
		// V3 시드를 비우고 검사한 뒤 내용 그대로 되돌린다(id는 새로 붙는다). 시험용 데카르트 행도 남기지 않는다.
		List<StarterQuote> seeded = starterQuotes.findAll();
		starterQuotes.deleteAll();
		try {
			mvc.perform(authed(get("/api/today"), me))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.kind").value("NONE"))
					.andExpect(jsonPath("$.quote").doesNotExist())
					.andExpect(jsonPath("$.starter").doesNotExist());

			StarterQuote starter = starterQuotes.save(new StarterQuote("나는 생각한다, 고로 존재한다.", "데카르트", "방법서설", "테스트 행"));
			quoteDue(me, "내일 문장", today().plusDays(1));

			MvcResult first = mvc.perform(authed(get("/api/today"), me))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.kind").value("STARTER"))
					.andExpect(jsonPath("$.quote").doesNotExist())
					.andExpect(jsonPath("$.starter.id").value(starter.getId()))
					.andExpect(jsonPath("$.starter.author").value("데카르트"))
					.andReturn();
			String question = read(first).get("starter").get("question").asString();
			assertThat(question).endsWith("?");
			// 시작 묶음 질문은 정해진 풀에서 오고, 같은 날 다시 열어도 같다.
			assertThat(question).isEqualTo(new FixedPoolPromptGenerator()
					.generate(new com.fold8.reading.quote.PromptGenerator.PromptRequest(starter.getId(), starter.getText(),
							starter.getWork(), starter.getAuthor(), 0, List.of()))
					.orElseThrow()
					.question());
			assertThat(read(mvc.perform(authed(get("/api/today"), me)).andReturn()).get("starter").get("id").asLong())
					.isEqualTo(starter.getId());
		}
		finally {
			starterQuotes.deleteAll();
			starterQuotes.saveAll(seeded.stream()
					.map(s -> new StarterQuote(s.getText(), s.getAuthor(), s.getWork(), s.getSourceNote()))
					.toList());
		}
	}

	@Test
	void 생각을_남기면_단계가_오르고_다음_돌아올_날이_온다_타임라인에_쌓인다() throws Exception {
		Account me = signUp();
		Quote quote = quoteDue(me, "문장", today());

		mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"  첫 생각  \"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.skipped").value(false))
				.andExpect(jsonPath("$.reflection.body").value("첫 생각"))
				.andExpect(jsonPath("$.reflection.reviewStageAtWrite").value(0))
				.andExpect(jsonPath("$.reviewStage").value(1))
				.andExpect(jsonPath("$.reviewCount").value(1))
				.andExpect(jsonPath("$.nextReviewAt").value(today().plusDays(3).toString()));

		mvc.perform(authed(get("/api/quotes/" + quote.getId()), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.quote.id").value(quote.getId()))
				.andExpect(jsonPath("$.quote.reviewStage").value(1))
				.andExpect(jsonPath("$.quote.nextReviewAt").value(today().plusDays(3).toString()))
				.andExpect(jsonPath("$.quote.lastReviewedAt").exists())
				.andExpect(jsonPath("$.reflections.length()").value(1))
				.andExpect(jsonPath("$.reflections[0].body").value("첫 생각"));

		// 오늘 이미 마쳤으니 다시 쓰면 409
		mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"둘째 생각\"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_DUE"));
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId())).hasSize(1);
	}

	@Test
	void 빈_값은_건너뛰기_생각은_안_남고_단계만_오른다() throws Exception {
		Account me = signUp();
		Quote quote = quoteDue(me, "문장", today().minusDays(1));

		mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"   \"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.skipped").value(true))
				.andExpect(jsonPath("$.reflection").doesNotExist())
				.andExpect(jsonPath("$.reviewStage").value(1))
				.andExpect(jsonPath("$.reviewCount").value(1))
				.andExpect(jsonPath("$.nextReviewAt").value(today().plusDays(3).toString()));
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId())).isEmpty();

		// body가 없는 {}도 건너뛰기
		Quote another = quoteDue(me, "다른 문장", today());
		mvc.perform(authed(post("/api/quotes/" + another.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.skipped").value(true));
	}

	@Test
	void 아직_돌아올_날이_아닌_글귀에는_생각을_남길_수_없다() throws Exception {
		Account me = signUp();
		// 어제 곱씹어 1단계가 됐고 이틀 뒤 돌아오는 글귀: 저장 당일이 아니므로 첫 생각 예외에 걸리지 않는다
		Quote reviewed = quoteDue(me, "이틀 뒤 문장", today().minusDays(1));
		reviewed.completeReview(1, today().plusDays(2), now().minus(1, ChronoUnit.DAYS));
		quotes.save(reviewed);
		// 단계 0이어도 다음 돌아올 날이 "오늘 저장했을 때의 날"(내일)이 아니면 저장 당일이 아니다
		Quote dayAfterTomorrow = quoteDue(me, "모레 문장", today().plusDays(2));

		for (Quote quote : List.of(reviewed, dayAfterTomorrow)) {
			mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
					.content("{\"body\":\"미리 쓰기\"}"))
					.andExpect(status().isConflict())
					.andExpect(jsonPath("$.code").value("QUOTE_NOT_DUE"));
			assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId())).isEmpty();
		}
	}

	@Test
	void 저장_당일_첫_생각은_201로_남고_단계와_돌아올_날은_그대로다() throws Exception {
		Account me = signUp();
		// POST /api/quotes와 같은 상태: 오늘 저장, 단계 0, 내일 돌아옴, 첫 생각 없음
		Quote saved = quoteDue(me, "오늘 저장한 문장", today().plusDays(1));

		mvc.perform(authed(post("/api/quotes/" + saved.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"  저장하면서 든 첫 생각  \"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.skipped").value(false))
				.andExpect(jsonPath("$.reflection.body").value("저장하면서 든 첫 생각"))
				.andExpect(jsonPath("$.reflection.reviewStageAtWrite").value(0))
				.andExpect(jsonPath("$.reviewStage").value(0))
				.andExpect(jsonPath("$.reviewCount").value(0))
				.andExpect(jsonPath("$.nextReviewAt").value(today().plusDays(1).toString()));

		Quote after = quotes.findById(saved.getId()).orElseThrow();
		assertThat(after.getReviewStage()).isZero();
		assertThat(after.getReviewCount()).isZero();
		assertThat(after.getNextReviewAt()).isEqualTo(today().plusDays(1));
		assertThat(after.getLastReviewedAt()).isNull();
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(saved.getId())).hasSize(1);

		// 첫 생각은 하나만: 두 번째는 409
		mvc.perform(authed(post("/api/quotes/" + saved.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"둘째 생각\"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_DUE"));
		// 저장 때 함께 보낸 첫 생각(POST /api/quotes)이 이미 있으면 역시 409
		Quote withFirst = quoteDue(me, "첫 생각과 함께 저장한 문장", today().plusDays(1));
		reflections.save(new Reflection(withFirst, me.user(), "저장 때 남긴 생각", 0));
		mvc.perform(authed(post("/api/quotes/" + withFirst.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"또 하나\"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_DUE"));
		// 저장 당일 빈 값은 건너뛰기가 아니라 409 (건너뛰기는 돌아온 날에만)
		Quote blank = quoteDue(me, "빈 값 문장", today().plusDays(1));
		mvc.perform(authed(post("/api/quotes/" + blank.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"   \"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_DUE"));
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(blank.getId())).isEmpty();
		assertThat(quotes.findById(blank.getId()).orElseThrow().getReviewCount()).isZero();
		// 오늘의 문장 후보에도 오르지 않는다 (돌아올 날은 여전히 내일)
		mvc.perform(authed(get("/api/today"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.kind").value(org.hamcrest.Matchers.not("QUOTE")));
	}

	@Test
	void 첫_생각을_남긴_뒤에도_이후_단계_간격은_그대로다() throws Exception {
		Account me = signUp();
		Quote saved = quoteDue(me, "문장", today().plusDays(1));
		mvc.perform(authed(post("/api/quotes/" + saved.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"첫 생각\"}"))
				.andExpect(status().isCreated());

		// 1일 → 3일 → 7일 → 21일 → 60일 → 60일: 첫 생각과 무관하게 D-I3 간격 그대로
		int[] expectedNextDays = { 3, 7, 21, 60, 60 };
		int[] expectedStage = { 1, 2, 3, 4, 4 };
		for (int i = 0; i < expectedNextDays.length; i++) {
			// 시계가 고정이라 날짜를 흐르게 할 수 없으니, 돌아올 날을 오늘로 당겨 "돌아온 날"을 만든다
			// (단계는 그대로, 마지막으로 마친 시각은 어제). completeReview가 횟수를 1 올리므로 기대값은 그 뒤 값으로 잡는다
			Quote q = quotes.findById(saved.getId()).orElseThrow();
			q.completeReview(q.getReviewStage(), today(), now().minus(1, ChronoUnit.DAYS));
			quotes.save(q);
			int countBefore = q.getReviewCount();

			mvc.perform(authed(post("/api/quotes/" + saved.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
					.content("{\"body\":\"" + (i + 1) + "번째 곱씹기\"}"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.reviewStage").value(expectedStage[i]))
					.andExpect(jsonPath("$.reviewCount").value(countBefore + 1))
					.andExpect(jsonPath("$.nextReviewAt").value(today().plusDays(expectedNextDays[i]).toString()));
		}
		// 타임라인: 첫 생각(0단계) + 곱씹기 5개, 오래된 순
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(saved.getId())).extracting(Reflection::getReviewStageAtWrite)
				.containsExactly(0, 0, 1, 2, 3, 4);
	}

	@Test
	void 마지막_단계_4에서는_단계가_그대로이고_60일_뒤에_돌아온다() throws Exception {
		Account me = signUp();
		Quote quote = quoteDue(me, "오래된 문장", today());
		quote.completeReview(4, today(), now().minus(61, ChronoUnit.DAYS));
		quotes.save(quote);

		mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"두 달 만에\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.reviewStage").value(4))
				.andExpect(jsonPath("$.reviewCount").value(2))
				.andExpect(jsonPath("$.nextReviewAt").value(today().plusDays(60).toString()));
	}

	@Test
	void 너무_긴_생각은_400() throws Exception {
		Account me = signUp();
		Quote quote = quoteDue(me, "문장", today());

		mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"" + "가".repeat(1001) + "\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		assertThat(quotes.findById(quote.getId()).orElseThrow().getReviewStage()).isZero();
	}

	@Test
	void 남의_글귀는_없는_것처럼_404() throws Exception {
		Account owner = signUp();
		Account other = signUp();
		Quote quote = quoteDue(owner, "주인의 문장", today());
		reflections.save(new Reflection(quote, owner.user(), "주인의 생각", 0));

		mvc.perform(authed(get("/api/quotes/" + quote.getId()), other))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_FOUND"));
		mvc.perform(authed(get("/api/quotes/" + quote.getId() + "/prompt"), other))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_FOUND"));
		mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), other).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"남의 글귀에 쓰기\"}"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_FOUND"));

		// 주인의 글귀는 그대로다.
		Quote untouched = quotes.findById(quote.getId()).orElseThrow();
		assertThat(untouched.getReviewStage()).isZero();
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId())).hasSize(1);
		// 주인은 본다.
		mvc.perform(authed(get("/api/quotes/" + quote.getId()), owner)).andExpect(status().isOk());
		// 없는 id와 지운 글귀도 404
		mvc.perform(authed(get("/api/quotes/999999999"), owner)).andExpect(status().isNotFound());
		quote.softDelete(now());
		quotes.save(quote);
		mvc.perform(authed(get("/api/quotes/" + quote.getId()), owner)).andExpect(status().isNotFound());
		mvc.perform(authed(get("/api/quotes/" + quote.getId()), owner)).andExpect(status().isNotFound());
	}

	@Test
	void 토큰_없이는_401() throws Exception {
		mvc.perform(get("/api/today")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/quotes/1")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/quotes/1/prompt")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/quotes/1/reflections").contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void 곱씹기_질문은_단계마다_한_번만_만들고_캐시한다() throws Exception {
		Account me = signUp();
		Book book = books.save(new Book(null, "데미안", "헤르만 헤세", null, null, BookSource.MANUAL));
		Quote quote = quotes.save(new Quote(me.user(), book, "새는 알에서 나오려고 투쟁한다.", 1, InputType.PHOTO, today()));
		reflections.save(new Reflection(quote, me.user(), "저장할 때 남긴 생각", 0));

		String expected = FakePromptGenerator.questionFor(quote.getId(), 0);
		mvc.perform(authed(get("/api/quotes/" + quote.getId() + "/prompt"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.quoteId").value(quote.getId()))
				.andExpect(jsonPath("$.reviewStage").value(0))
				.andExpect(jsonPath("$.question").value(expected))
				.andExpect(jsonPath("$.model").value(FakePromptGenerator.MODEL))
				.andExpect(jsonPath("$.createdAt").exists());
		mvc.perform(authed(get("/api/quotes/" + quote.getId() + "/prompt"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.question").value(expected));

		assertThat(fakePrompts.callsFor(quote.getId())).isEqualTo(1);
		assertThat(quotePrompts.findByQuoteIdAndReviewStage(quote.getId(), 0)).isPresent();
		var request = fakePrompts.requests().stream().filter(r -> r.quoteId() == quote.getId()).findFirst().orElseThrow();
		assertThat(request.quoteText()).isEqualTo("새는 알에서 나오려고 투쟁한다.");
		assertThat(request.bookTitle()).isEqualTo("데미안");
		assertThat(request.author()).isEqualTo("헤르만 헤세");
		assertThat(request.previousReflections()).containsExactly("저장할 때 남긴 생각");

		// 곱씹기를 마쳐 1단계가 되면 새 질문을 만든다.
		mvc.perform(authed(post("/api/quotes/" + quote.getId() + "/reflections"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"오늘 생각\"}"))
				.andExpect(status().isOk());
		mvc.perform(authed(get("/api/quotes/" + quote.getId() + "/prompt"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.reviewStage").value(1))
				.andExpect(jsonPath("$.question").value(FakePromptGenerator.questionFor(quote.getId(), 1)));
		assertThat(fakePrompts.callsFor(quote.getId())).isEqualTo(2);
		assertThat(fakePrompts.requests().getLast().previousReflections()).containsExactly("저장할 때 남긴 생각", "오늘 생각");
	}

	@Test
	void 생성기가_비어_있으면_정해진_질문_풀로_폴백한다() throws Exception {
		Account me = signUp();
		Quote quote = quoteDue(me, "문장", today());
		fakePrompts.setEmpty(true);
		try {
			mvc.perform(authed(get("/api/quotes/" + quote.getId() + "/prompt"), me))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.model").value(FixedPoolPromptGenerator.MODEL))
					.andExpect(jsonPath("$.question").value(org.hamcrest.Matchers.endsWith("?")));
		}
		finally {
			fakePrompts.setEmpty(false);
		}
	}

}
