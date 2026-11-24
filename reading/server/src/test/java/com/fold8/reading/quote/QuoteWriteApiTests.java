package com.fold8.reading.quote;

import com.fold8.reading.FixedClockTestConfiguration;
import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.book.Book;
import com.fold8.reading.book.BookRepository;
import com.fold8.reading.book.BookSource;
import com.fold8.reading.common.KoreaTime;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * D-I4b: POST / PATCH / DELETE /api/quotes (B5 저장, D2 고치기·삭제). 시계는 2026-11-24 12:00 KST로 고정.
 * 입력 검증 규칙: 형식 오류는 400 BAD_REQUEST, 뜻이 안 맞는 참조(없는 책, bookId와 book 동시)는 400 + 세부 코드, 남의 글귀는 404.
 */
@Import({ TestcontainersConfiguration.class, FixedClockTestConfiguration.class })
@SpringBootTest
@AutoConfigureMockMvc
class QuoteWriteApiTests {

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

	private MockHttpServletRequestBuilder postQuote(Account account, String body) {
		return authed(post("/api/quotes"), account).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private MockHttpServletRequestBuilder patchQuote(Account account, Long id, String body) {
		return authed(patch("/api/quotes/" + id), account).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private LocalDate today() {
		return KoreaTime.today(clock);
	}

	private JsonNode read(MvcResult result) throws Exception {
		return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

	private Quote reload(Long id) {
		return quotes.findById(id).orElseThrow();
	}

	// ---- POST /api/quotes ----

	@Test
	void 책과_첫_생각을_붙여_저장하면_단계_0으로_내일_돌아오고_온보딩이_끝난다() throws Exception {
		Account me = signUp();
		assertThat(me.user().getOnboardedAt()).isNull();
		Book book = books.save(new Book(null, "님의 침묵", "한용운", null, null, BookSource.MANUAL));

		MvcResult result = mvc.perform(postQuote(me, """
				{"text":"  우리는 만날 때에 떠날 것을 염려하는 것과 같이 떠날 때에 다시 만날 것을 믿습니다.  ",
				 "inputType":"PHOTO","bookId":%d,"page":12,"firstReflection":"  이별 이야기인 줄 알았다.  "}
				""".formatted(book.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.quote.id").exists())
				.andExpect(jsonPath("$.quote.text").value("우리는 만날 때에 떠날 것을 염려하는 것과 같이 떠날 때에 다시 만날 것을 믿습니다."))
				.andExpect(jsonPath("$.quote.page").value(12))
				.andExpect(jsonPath("$.quote.inputType").value("PHOTO"))
				.andExpect(jsonPath("$.quote.book.id").value(book.getId()))
				.andExpect(jsonPath("$.quote.book.title").value("님의 침묵"))
				.andExpect(jsonPath("$.quote.reviewStage").value(0))
				.andExpect(jsonPath("$.quote.reviewCount").value(0))
				.andExpect(jsonPath("$.quote.nextReviewAt").value(today().plusDays(1).toString()))
				.andExpect(jsonPath("$.quote.nextReviewAt").value("2026-11-25"))
				.andExpect(jsonPath("$.quote.lastReviewedAt").doesNotExist())
				.andExpect(jsonPath("$.firstReflection.body").value("이별 이야기인 줄 알았다."))
				.andExpect(jsonPath("$.firstReflection.reviewStageAtWrite").value(0))
				.andReturn();
		long quoteId = read(result).get("quote").get("id").asLong();

		Quote saved = reload(quoteId);
		assertThat(saved.getReviewStage()).isZero();
		assertThat(saved.isDue(today())).isFalse();
		assertThat(saved.isDue(today().plusDays(1))).isTrue();
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quoteId)).extracting(Reflection::getBody)
				.containsExactly("이별 이야기인 줄 알았다.");
		assertThat(users.findById(me.user().getId()).orElseThrow().getOnboardedAt())
				.isEqualTo(FixedClockTestConfiguration.FIXED_NOW);
		mvc.perform(authed(get("/api/me"), me)).andExpect(jsonPath("$.onboarded").value(true));

		// D2 상세에 첫 생각이 타임라인 첫 칸으로 보인다.
		mvc.perform(authed(get("/api/quotes/" + quoteId), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.reflections.length()").value(1))
				.andExpect(jsonPath("$.reflections[0].body").value("이별 이야기인 줄 알았다."));
		// 오늘의 문장에는 아직 안 나온다 (내일부터).
		mvc.perform(authed(get("/api/today"), me)).andExpect(jsonPath("$.kind").value(org.hamcrest.Matchers.not("QUOTE")));
	}

	@Test
	void 책_없이_첫_생각_없이도_저장된다_공백_생각은_저장하지_않는다() throws Exception {
		Account me = signUp();

		MvcResult result = mvc.perform(postQuote(me, "{\"text\":\"문장\",\"inputType\":\"MANUAL\",\"firstReflection\":\"   \"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.quote.book").doesNotExist())
				.andExpect(jsonPath("$.quote.page").doesNotExist())
				.andExpect(jsonPath("$.firstReflection").doesNotExist())
				.andReturn();
		long quoteId = read(result).get("quote").get("id").asLong();
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quoteId)).isEmpty();
		assertThat(reload(quoteId).getBook()).isNull();
	}

	@Test
	void 직접_적은_책은_MANUAL로_만들고_같은_제목_지은이는_다시_쓴다() throws Exception {
		Account me = signUp();
		String title = "직접 적은 책 " + UUID.randomUUID();

		MvcResult first = mvc.perform(postQuote(me, """
				{"text":"첫 문장","inputType":"SCREENSHOT","book":{"title":"%s","author":"  무명  "}}
				""".formatted(title)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.quote.book.title").value(title))
				.andExpect(jsonPath("$.quote.book.author").value("무명"))
				.andReturn();
		long bookId = read(first).get("quote").get("book").get("id").asLong();
		assertThat(books.findById(bookId).orElseThrow().getSource()).isEqualTo(BookSource.MANUAL);

		mvc.perform(postQuote(me, """
				{"text":"둘째 문장","inputType":"SCREENSHOT","book":{"title":"%s","author":"무명"}}
				""".formatted(title)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.quote.book.id").value(bookId));

		// 지은이 없는 직접 입력도 된다.
		mvc.perform(postQuote(me, "{\"text\":\"셋째 문장\",\"inputType\":\"MANUAL\",\"book\":{\"title\":\"지은이 모름\"}}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.quote.book.title").value("지은이 모름"))
				.andExpect(jsonPath("$.quote.book.author").doesNotExist());
	}

	@Test
	void 형식_오류는_400_BAD_REQUEST_이고_저장되지_않는다() throws Exception {
		Account me = signUp();
		long before = quotes.count();

		// text 없음 / 공백 / 너무 긺, inputType 없음 / 모르는 값, page 0, 깨진 JSON, 직접 입력 책의 제목 없음
		String[] bodies = { "{\"inputType\":\"MANUAL\"}", "{\"text\":\"   \",\"inputType\":\"MANUAL\"}",
				"{\"text\":\"" + "가".repeat(QuoteCreateRequest.MAX_TEXT_LENGTH + 1) + "\",\"inputType\":\"MANUAL\"}",
				"{\"text\":\"문장\"}", "{\"text\":\"문장\",\"inputType\":\"VOICE\"}",
				"{\"text\":\"문장\",\"inputType\":\"MANUAL\",\"page\":0}", "{\"text\":",
				"{\"text\":\"문장\",\"inputType\":\"MANUAL\",\"book\":{\"author\":\"무명\"}}",
				"{\"text\":\"문장\",\"inputType\":\"MANUAL\",\"firstReflection\":\"" + "나".repeat(1001) + "\"}" };
		for (String body : bodies) {
			mvc.perform(postQuote(me, body))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		}
		assertThat(quotes.count()).isEqualTo(before);
	}

	@Test
	void 없는_책_id는_400_BOOK_NOT_FOUND_bookId와_book을_함께_보내면_400_BOOK_CONFLICT() throws Exception {
		Account me = signUp();
		Book book = books.save(new Book(null, "진달래꽃", "김소월", null, null, BookSource.MANUAL));

		mvc.perform(postQuote(me, "{\"text\":\"문장\",\"inputType\":\"MANUAL\",\"bookId\":999999999}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BOOK_NOT_FOUND"));
		mvc.perform(postQuote(me, """
				{"text":"문장","inputType":"MANUAL","bookId":%d,"book":{"title":"다른 책"}}
				""".formatted(book.getId())))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BOOK_CONFLICT"));
		assertThat(quotes.findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(me.user().getId())).isEmpty();
	}

	// ---- PATCH /api/quotes/{id} ----

	@Test
	void 고치기는_글귀_쪽수_책만_바꾸고_간격_반복_상태는_그대로다() throws Exception {
		Account me = signUp();
		Book book = books.save(new Book(null, "날개", "이상", null, null, BookSource.MANUAL));
		Quote quote = quotes.save(new Quote(me.user(), book, "원래 문장", 3, InputType.PHOTO, today()));
		quote.completeReview(2, today().plusDays(7), clock.instant());
		quotes.save(quote);
		reflections.save(new Reflection(quote, me.user(), "생각", 1));

		// 책을 떼고 쪽수를 지운다 (null = 없음)
		mvc.perform(patchQuote(me, quote.getId(), "{\"text\":\" 고친 문장 \"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(quote.getId()))
				.andExpect(jsonPath("$.text").value("고친 문장"))
				.andExpect(jsonPath("$.page").doesNotExist())
				.andExpect(jsonPath("$.book").doesNotExist())
				.andExpect(jsonPath("$.reviewStage").value(2))
				.andExpect(jsonPath("$.reviewCount").value(1))
				.andExpect(jsonPath("$.nextReviewAt").value(today().plusDays(7).toString()));

		// 다른 책을 붙인다
		Book other = books.save(new Book(null, "무정", "이광수", null, null, BookSource.MANUAL));
		mvc.perform(patchQuote(me, quote.getId(), "{\"text\":\"고친 문장\",\"bookId\":%d,\"page\":45}".formatted(other.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.book.id").value(other.getId()))
				.andExpect(jsonPath("$.page").value(45));

		Quote reloaded = reload(quote.getId());
		assertThat(reloaded.getText()).isEqualTo("고친 문장");
		assertThat(reloaded.getPage()).isEqualTo(45);
		assertThat(reloaded.getReviewStage()).isEqualTo(2);
		assertThat(reloaded.getInputType()).isEqualTo(InputType.PHOTO);
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId())).hasSize(1);

		// 형식 오류·없는 책
		mvc.perform(patchQuote(me, quote.getId(), "{\"page\":1}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		mvc.perform(patchQuote(me, quote.getId(), "{\"text\":\"문장\",\"bookId\":999999999}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BOOK_NOT_FOUND"));
		assertThat(reload(quote.getId()).getText()).isEqualTo("고친 문장");
	}

	// ---- DELETE /api/quotes/{id} ----

	@Test
	void 삭제는_soft_delete이고_이후_모든_조회에서_빠진다() throws Exception {
		Account me = signUp();
		Quote quote = quotes.save(new Quote(me.user(), null, "지울 문장", null, InputType.MANUAL, today()));
		reflections.save(new Reflection(quote, me.user(), "생각", 0));

		mvc.perform(authed(delete("/api/quotes/" + quote.getId()), me)).andExpect(status().isNoContent());

		Quote deleted = reload(quote.getId());
		assertThat(deleted.isDeleted()).isTrue();
		assertThat(deleted.getDeletedAt()).isEqualTo(FixedClockTestConfiguration.FIXED_NOW);
		mvc.perform(authed(get("/api/quotes/" + quote.getId()), me)).andExpect(status().isNotFound());
		mvc.perform(authed(get("/api/today"), me)).andExpect(jsonPath("$.kind").value(org.hamcrest.Matchers.not("QUOTE")));
		mvc.perform(authed(get("/api/home"), me)).andExpect(jsonPath("$.recentQuotes.length()").value(0));
		// 두 번 지우면 404, 고치기도 404
		mvc.perform(authed(delete("/api/quotes/" + quote.getId()), me))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_FOUND"));
		mvc.perform(patchQuote(me, quote.getId(), "{\"text\":\"되살리기\"}")).andExpect(status().isNotFound());
	}

	// ---- 남의 글귀 ----

	@Test
	void 남의_글귀는_고치거나_지울_수_없다_404() throws Exception {
		Account owner = signUp();
		Account other = signUp();
		Quote quote = quotes.save(new Quote(owner.user(), null, "주인의 문장", 7, InputType.MANUAL, today()));

		mvc.perform(patchQuote(other, quote.getId(), "{\"text\":\"남이 고침\"}"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_FOUND"));
		mvc.perform(authed(delete("/api/quotes/" + quote.getId()), other))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("QUOTE_NOT_FOUND"));

		Quote untouched = reload(quote.getId());
		assertThat(untouched.getText()).isEqualTo("주인의 문장");
		assertThat(untouched.getPage()).isEqualTo(7);
		assertThat(untouched.isDeleted()).isFalse();
		// 경로 변수 타입이 틀리면 400
		mvc.perform(authed(get("/api/quotes/abc"), other))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
	}

	@Test
	void 토큰_없이는_401() throws Exception {
		mvc.perform(post("/api/quotes").contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"문장\",\"inputType\":\"MANUAL\"}"))
				.andExpect(status().isUnauthorized());
		mvc.perform(patch("/api/quotes/1").contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"문장\"}"))
				.andExpect(status().isUnauthorized());
		mvc.perform(delete("/api/quotes/1")).andExpect(status().isUnauthorized());
	}

}
