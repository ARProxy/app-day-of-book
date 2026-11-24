package com.fold8.reading.quote;

import com.fold8.reading.book.Book;
import com.fold8.reading.book.BookService;
import com.fold8.reading.common.ApiException;
import com.fold8.reading.reflection.Reflection;
import com.fold8.reading.reflection.ReflectionRepository;
import com.fold8.reading.reflection.ReflectionResponse;
import com.fold8.reading.review.ReviewSchedule;
import com.fold8.reading.user.User;
import com.fold8.reading.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * 글귀 저장·고치기·삭제 (backend-design.md 5절 B5·D2, 7.1절).
 * 읽기 쪽 {@link QuoteService}와 달리 트랜잭션 안에서 돈다 (책 캐시의 유일 제약 충돌은 {@link BookService}가 자기 호출 안에서 처리하고,
 * 여기서는 이미 만들어진 책 id만 쓴다).
 */
@Service
public class QuoteWriteService {

	public static final String BOOK_CONFLICT = "BOOK_CONFLICT";

	private final QuoteRepository quotes;

	private final ReflectionRepository reflections;

	private final UserRepository users;

	private final BookService books;

	private final ReviewSchedule schedule;

	public QuoteWriteService(QuoteRepository quotes, ReflectionRepository reflections, UserRepository users,
			BookService books, ReviewSchedule schedule) {
		this.quotes = quotes;
		this.reflections = reflections;
		this.users = users;
		this.books = books;
		this.schedule = schedule;
	}

	/**
	 * B5 저장: 단계 0, 내일(KST) 돌아온다. 첫 생각은 단계 0에 남기고 단계를 올리지 않는다 (내일 돌아올 때가 첫 곱씹기).
	 * 첫 글귀를 저장하면 온보딩을 마친 것으로 본다 ({@code users.onboarded_at}).
	 */
	@Transactional
	public QuoteCreateResponse create(Long userId, QuoteCreateRequest request) {
		User user = users.findById(userId).orElseThrow();
		Book book = resolveBook(request.bookId(), request.book());
		LocalDate today = schedule.today();
		Quote quote = quotes.save(new Quote(user, book, request.text().strip(), request.page(), request.inputType(),
				schedule.nextReviewDate(0, today)));

		Reflection first = null;
		String body = request.firstReflection() == null ? "" : request.firstReflection().strip();
		if (!body.isEmpty()) {
			first = reflections.save(new Reflection(quote, user, body, 0));
		}
		if (user.getOnboardedAt() == null) {
			user.markOnboarded(schedule.now());
		}
		return new QuoteCreateResponse(QuoteSummary.from(quote), first == null ? null : ReflectionResponse.from(first));
	}

	/** D2 고치기: 글귀·쪽수·책만. 없거나 남의 것이면 404 {@code QUOTE_NOT_FOUND}. */
	@Transactional
	public QuoteSummary update(Long userId, Long quoteId, QuoteUpdateRequest request) {
		Quote quote = owned(userId, quoteId);
		quote.setText(request.text().strip());
		quote.setPage(request.page());
		quote.setBook(resolveBook(request.bookId(), request.book()));
		return QuoteSummary.from(quote);
	}

	/** D2 삭제: soft delete. 생각·질문 캐시는 남지만 글귀가 빠지므로 어느 조회에도 나오지 않는다. 다시 지우면 404. */
	@Transactional
	public void delete(Long userId, Long quoteId) {
		Quote quote = owned(userId, quoteId);
		quote.softDelete(schedule.now());
	}

	private Quote owned(Long userId, Long quoteId) {
		return quotes.findByIdAndUserIdAndDeletedAtIsNull(quoteId, userId)
				.orElseThrow(() -> ApiException.notFound(QuoteService.QUOTE_NOT_FOUND, "글귀를 찾을 수 없습니다."));
	}

	/** bookId(검색·최근 책) 또는 book(직접 입력) 중 하나. 둘 다면 400, 둘 다 없으면 책 없이. */
	private Book resolveBook(Long bookId, QuoteCreateRequest.ManualBook manual) {
		if (bookId != null && manual != null) {
			throw ApiException.badRequest(BOOK_CONFLICT, "bookId와 book 중 하나만 보내 주세요.");
		}
		if (bookId != null) {
			return books.require(bookId);
		}
		if (manual != null) {
			return books.manual(manual.title(), manual.author());
		}
		return null;
	}

}
