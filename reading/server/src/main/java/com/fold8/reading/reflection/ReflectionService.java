package com.fold8.reading.reflection;

import com.fold8.reading.common.ApiException;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuoteRepository;
import com.fold8.reading.quote.QuoteService;
import com.fold8.reading.review.ReviewSchedule;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/** 곱씹기 저장·건너뛰기 (backend-design.md 7.1절). 둘 다 단계를 올리고 다음 돌아올 날을 정한다. */
@Service
public class ReflectionService {

	public static final String QUOTE_NOT_DUE = "QUOTE_NOT_DUE";

	private final QuoteRepository quotes;

	private final ReflectionRepository reflections;

	private final ReviewSchedule schedule;

	public ReflectionService(QuoteRepository quotes, ReflectionRepository reflections, ReviewSchedule schedule) {
		this.quotes = quotes;
		this.reflections = reflections;
		this.schedule = schedule;
	}

	/**
	 * 오늘 돌아온 글귀에만 쓸 수 있다. 아직 돌아올 날이 아니면(오늘 이미 마친 경우 포함) 409 {@code QUOTE_NOT_DUE}.
	 * 빈 값은 건너뛰기: 생각 행을 만들지 않고 단계만 올린다.
	 */
	@Transactional
	public ReflectionResult reflect(Long userId, Long quoteId, String rawBody) {
		Quote quote = quotes.findByIdAndUserIdAndDeletedAtIsNull(quoteId, userId)
				.orElseThrow(() -> ApiException.notFound(QuoteService.QUOTE_NOT_FOUND, "글귀를 찾을 수 없습니다."));
		LocalDate today = schedule.today();
		if (!quote.isDue(today)) {
			throw ApiException.conflict(QUOTE_NOT_DUE,
					"이 문장은 " + quote.getNextReviewAt() + "에 다시 돌아옵니다. 그때 생각을 남겨 주세요.");
		}

		String body = rawBody == null ? "" : rawBody.strip();
		Reflection saved = body.isEmpty() ? null
				: reflections.save(new Reflection(quote, quote.getUser(), body, quote.getReviewStage()));

		int nextStage = schedule.nextStage(quote.getReviewStage());
		quote.completeReview(nextStage, schedule.nextReviewDate(nextStage, today), schedule.now());

		return new ReflectionResult(saved == null, saved == null ? null : ReflectionResponse.from(saved),
				quote.getReviewStage(), quote.getReviewCount(), quote.getNextReviewAt());
	}

}
