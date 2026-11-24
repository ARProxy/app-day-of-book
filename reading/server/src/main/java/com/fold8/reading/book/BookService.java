package com.fold8.reading.book;

import com.fold8.reading.common.ApiException;
import com.fold8.reading.quote.QuoteRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * 책 검색(외부 API 프록시 + {@code books} 캐시), 최근 책, 내 책별 글귀 수 (backend-design.md 5절 B4·D3).
 * <p>
 * 검색 결과는 {@code books}에 넣고 id를 붙여 돌려준다. 그래야 글귀 저장이 {@code bookId}만 보내면 된다.
 * 캐시 키는 ISBN13, 없으면 제목+지은이. 같은 책을 동시에 두 번 넣는 유일 제약 충돌은 잡아서 먼저 들어간 것을 쓴다
 * (그래서 메서드에 바깥 @Transactional을 두지 않는다 — rollback-only가 되면 다시 읽을 수 없다).
 */
@Service
public class BookService {

	public static final String BOOK_NOT_FOUND = "BOOK_NOT_FOUND";

	/** 검색 결과 상한. B4 화면이 한 번에 보여 줄 만한 수 (가설). */
	public static final int SEARCH_LIMIT = 10;

	/** 최근 책 수. 시안 B4는 3권을 보여 준다. 조금 넉넉히 둔다 (가설). */
	public static final int RECENT_LIMIT = 5;

	private final BookRepository books;

	private final QuoteRepository quotes;

	private final BookSearchClient searchClient;

	public BookService(BookRepository books, QuoteRepository quotes, BookSearchClient searchClient) {
		this.books = books;
		this.quotes = quotes;
		this.searchClient = searchClient;
	}

	/** B4 검색. 외부 결과를 캐시하고 id가 붙은 목록을 돌려준다. 순서는 외부 API가 준 순서. */
	public List<BookResponse> search(String query) {
		return searchClient.search(query.strip(), SEARCH_LIMIT).stream()
				.filter(result -> result.title() != null && !result.title().isBlank())
				.map(this::cache)
				.map(BookResponse::from)
				.toList();
	}

	/** 사용자가 직접 입력한 책 (검색에 없을 때). 같은 제목+지은이의 직접 입력 책이 있으면 그것을 쓴다. */
	public Book manual(String title, String author) {
		return findOrCreate(new Book(null, title.strip(), blankToNull(author), null, null, BookSource.MANUAL));
	}

	/** 글귀 저장·수정이 보낸 {@code bookId}. 없으면 400 {@code BOOK_NOT_FOUND} (URL 자원이 아니라 요청 본문의 참조라 404가 아니다). */
	public Book require(Long bookId) {
		return books.findById(bookId)
				.orElseThrow(() -> ApiException.badRequest(BOOK_NOT_FOUND, "책을 찾을 수 없습니다. 다시 검색해 주세요."));
	}

	/** B4 최근 책: 내 글귀가 가장 최근에 붙은 책부터 {@value #RECENT_LIMIT}권. */
	@Transactional(readOnly = true)
	public List<BookUsage> recent(Long userId) {
		return books.findRecentUsageByUser(userId, Limit.of(RECENT_LIMIT));
	}

	/** D3 책별 모아 보기: 글귀가 많은 책부터 전부. 책 없는 글귀 수는 따로 센다. */
	@Transactional(readOnly = true)
	public MyBooksResponse mine(Long userId) {
		List<BookUsage> usage = books.findAllUsageByUser(userId);
		long withoutBook = quotes.countByUserIdAndBookIsNullAndDeletedAtIsNull(userId);
		return new MyBooksResponse(usage, withoutBook);
	}

	private Book cache(BookSearchClient.BookSearchResult result) {
		return findOrCreate(new Book(blankToNull(result.isbn13()), result.title().strip(), blankToNull(result.author()),
				blankToNull(result.publisher()), blankToNull(result.coverUrl()), BookSource.API));
	}

	private Book findOrCreate(Book candidate) {
		Optional<Book> existing = lookup(candidate);
		if (existing.isPresent()) {
			return existing.get();
		}
		try {
			return books.save(candidate);
		}
		catch (DataIntegrityViolationException raced) {
			// 같은 ISBN을 동시에 두 번 넣었다: 먼저 들어간 것을 쓴다.
			return lookup(candidate).orElseThrow(() -> raced);
		}
	}

	private Optional<Book> lookup(Book candidate) {
		if (candidate.getIsbn13() != null) {
			return books.findByIsbn13(candidate.getIsbn13());
		}
		return books.findFirstByIsbn13IsNullAndTitleAndAuthorOrderByIdAsc(candidate.getTitle(), candidate.getAuthor());
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.strip();
	}

	/** {@code GET /api/books/mine}. {@code withoutBook}은 책을 붙이지 않은 내 글귀 수. */
	public record MyBooksResponse(List<BookUsage> books, long withoutBook) {
	}

}
