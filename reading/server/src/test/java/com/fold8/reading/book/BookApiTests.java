package com.fold8.reading.book;

import com.fold8.reading.FixedClockTestConfiguration;
import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.common.KoreaTime;
import com.fold8.reading.quote.InputType;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuoteRepository;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** D-I4b: GET /api/books?query= (B4 검색, 가짜 검색 클라이언트 + 캐시), /api/books/recent (B4 최근 책), /api/books/mine (D3). */
@Import({ TestcontainersConfiguration.class, FixedClockTestConfiguration.class })
@SpringBootTest
@AutoConfigureMockMvc
class BookApiTests {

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
	BookSearchClient searchClient;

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

	private Quote quoteWith(Account account, Book book, String text) {
		return quotes.save(new Quote(account.user(), book, text, null, InputType.MANUAL, today().plusDays(1)));
	}

	// ---- GET /api/books?query= ----

	@Test
	void 기본_설정은_가짜_검색_클라이언트다() {
		assertThat(searchClient).isInstanceOf(FakeBookSearchClient.class);
	}

	@Test
	void 검색_결과는_books에_캐시되고_id가_붙어_같은_책은_같은_id다() throws Exception {
		Account me = signUp();

		MvcResult first = mvc.perform(authed(get("/api/books").param("query", "한용운"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.books.length()").value(2))
				.andExpect(jsonPath("$.books[0].title").value("님의 침묵"))
				.andExpect(jsonPath("$.books[0].author").value("한용운"))
				.andExpect(jsonPath("$.books[0].publisher").value("회동서관"))
				.andExpect(jsonPath("$.books[0].source").value("API"))
				.andExpect(jsonPath("$.books[0].id").exists())
				.andExpect(jsonPath("$.books[1].title").value("사랑하는 까닭"))
				.andReturn();
		long withIsbn = read(first).get("books").get(0).get("id").asLong();
		long withoutIsbn = read(first).get("books").get(1).get("id").asLong();
		assertThat(books.findById(withIsbn).orElseThrow().getIsbn13()).isEqualTo("9790000000011");
		assertThat(books.findById(withoutIsbn).orElseThrow().getIsbn13()).isNull();

		// 다시 검색해도(다른 사용자여도) 새 행을 만들지 않는다: ISBN으로, ISBN이 없으면 제목+지은이로 찾는다.
		Account other = signUp();
		MvcResult second = mvc.perform(authed(get("/api/books").param("query", "침묵"), other))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.books.length()").value(1))
				.andReturn();
		assertThat(read(second).get("books").get(0).get("id").asLong()).isEqualTo(withIsbn);
		MvcResult third = mvc.perform(authed(get("/api/books").param("query", "사랑하는"), other)).andReturn();
		assertThat(read(third).get("books").get(0).get("id").asLong()).isEqualTo(withoutIsbn);

		// 검색 결과의 id로 글귀를 저장할 수 있다.
		mvc.perform(authed(post("/api/quotes"), me).contentType(MediaType.APPLICATION_JSON)
				.content("{\"text\":\"문장\",\"inputType\":\"SCREENSHOT\",\"bookId\":" + withIsbn + "}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.quote.book.id").value(withIsbn));

		// 없는 책은 빈 목록, 대소문자는 무시
		mvc.perform(authed(get("/api/books").param("query", "없는 책 " + UUID.randomUUID()), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.books.length()").value(0));
	}

	@Test
	void 검색어가_없거나_공백이거나_너무_길면_400() throws Exception {
		Account me = signUp();

		mvc.perform(authed(get("/api/books"), me))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		mvc.perform(authed(get("/api/books").param("query", "   "), me))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		mvc.perform(authed(get("/api/books").param("query", "가".repeat(BookController.QUERY_MAX_LENGTH + 1)), me))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
	}

	// ---- GET /api/books/recent, /api/books/mine ----

	@Test
	void 최근_책은_내_글귀가_최근에_붙은_순서이고_내_책별_글귀_수는_많은_순서다() throws Exception {
		Account me = signUp();
		Account other = signUp();
		Book a = books.save(new Book(null, "A " + UUID.randomUUID(), "가", null, null, BookSource.MANUAL));
		Book b = books.save(new Book(null, "B " + UUID.randomUUID(), "나", null, null, BookSource.MANUAL));
		Book c = books.save(new Book(null, "C " + UUID.randomUUID(), "다", null, null, BookSource.MANUAL));
		// a: 글귀 3개(가장 오래), b: 1개(가장 최근), c: 1개(지운 것) → 안 나옴
		quoteWith(me, a, "a1");
		quoteWith(me, a, "a2");
		quoteWith(me, a, "a3");
		quoteWith(me, b, "b1");
		Quote deleted = quoteWith(me, c, "c1");
		deleted.softDelete(clock.instant());
		quotes.save(deleted);
		quoteWith(me, null, "책 없는 문장");
		quoteWith(me, null, "책 없는 문장 2");
		quoteWith(other, c, "남의 문장");

		mvc.perform(authed(get("/api/books/mine"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.books.length()").value(2))
				.andExpect(jsonPath("$.books[0].id").value(a.getId()))
				.andExpect(jsonPath("$.books[0].title").value(a.getTitle()))
				.andExpect(jsonPath("$.books[0].author").value("가"))
				.andExpect(jsonPath("$.books[0].quoteCount").value(3))
				.andExpect(jsonPath("$.books[0].lastQuoteAt").exists())
				.andExpect(jsonPath("$.books[1].id").value(b.getId()))
				.andExpect(jsonPath("$.books[1].quoteCount").value(1))
				.andExpect(jsonPath("$.withoutBook").value(2));

		MvcResult recent = mvc.perform(authed(get("/api/books/recent"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.books.length()").value(2))
				.andReturn();
		// b가 가장 최근(createdAt이 같은 마이크로초면 id가 큰 쪽이 앞). a는 3개를 묶어 한 줄.
		JsonNode list = read(recent).get("books");
		assertThat(list.get(0).get("id").asLong()).isEqualTo(b.getId());
		assertThat(list.get(1).get("id").asLong()).isEqualTo(a.getId());
		assertThat(list.get(1).get("quoteCount").asLong()).isEqualTo(3);

		// 남은 사용자는 자기 것만 본다.
		mvc.perform(authed(get("/api/books/mine"), other))
				.andExpect(jsonPath("$.books.length()").value(1))
				.andExpect(jsonPath("$.books[0].id").value(c.getId()))
				.andExpect(jsonPath("$.withoutBook").value(0));
		// 글귀가 없는 사용자는 빈 목록
		Account fresh = signUp();
		mvc.perform(authed(get("/api/books/recent"), fresh)).andExpect(jsonPath("$.books.length()").value(0));
		mvc.perform(authed(get("/api/books/mine"), fresh))
				.andExpect(jsonPath("$.books.length()").value(0))
				.andExpect(jsonPath("$.withoutBook").value(0));
	}

	@Test
	void 최근_책은_5권까지다() throws Exception {
		Account me = signUp();
		for (int i = 0; i < BookService.RECENT_LIMIT + 2; i++) {
			Book book = books.save(new Book(null, "책 " + i + " " + UUID.randomUUID(), null, null, null, BookSource.MANUAL));
			quoteWith(me, book, "문장 " + i);
		}
		mvc.perform(authed(get("/api/books/recent"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.books.length()").value(BookService.RECENT_LIMIT));
		mvc.perform(authed(get("/api/books/mine"), me))
				.andExpect(jsonPath("$.books.length()").value(BookService.RECENT_LIMIT + 2));
	}

	@Test
	void 토큰_없이는_401() throws Exception {
		mvc.perform(get("/api/books").param("query", "침묵")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/books/recent")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/books/mine")).andExpect(status().isUnauthorized());
	}

}
