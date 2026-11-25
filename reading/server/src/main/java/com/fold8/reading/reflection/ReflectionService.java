package com.fold8.reading.reflection;

import com.fold8.reading.common.ApiException;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuoteRepository;
import com.fold8.reading.quote.QuoteService;
import com.fold8.reading.review.ReviewSchedule;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * 곱씹기 저장·건너뛰기 (backend-design.md 7.1절). 둘 다 단계를 올리고 다음 돌아올 날을 정한다.
 * 예외로 **저장 당일의 첫 생각**(D-I14)은 단계를 올리지 않고 생각 행만 만든다 — 시안 B5가 저장 완료 화면에서 첫 생각을 받기 때문.
 */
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
	 * 오늘 돌아온 글귀에는 곱씹기(생각 또는 건너뛰기)를 쓴다: 단계가 오르고 다음 돌아올 날이 정해진다.
	 * 오늘 저장한 글귀(단계 0, 아직 생각 없음)에는 첫 생각 하나를 남길 수 있다: 단계 0에 행만 만들고 간격은 그대로(내일 돌아옴).
	 * 그 밖(아직 돌아올 날이 아님, 오늘 이미 마침, 첫 생각을 이미 남김, 저장 당일 빈 값)은 409 {@code QUOTE_NOT_DUE}.
	 * 빈 값은 건너뛰기: 생각 행을 만들지 않고 단계만 올린다.
	 */
	@Transactional
	public ReflectionOutcome reflect(Long userId, Long quoteId, String rawBody) {
		Quote quote = quotes.findByIdAndUserIdAndDeletedAtIsNull(quoteId, userId)
				.orElseThrow(() -> ApiException.notFound(QuoteService.QUOTE_NOT_FOUND, "글귀를 찾을 수 없습니다."));
		LocalDate today = schedule.today();
		String body = rawBody == null ? "" : rawBody.strip();

		if (!quote.isDue(today)) {
			if (isSavedToday(quote, today) && !body.isEmpty()) {
				return firstThought(quote, body);
			}
			throw ApiException.conflict(QUOTE_NOT_DUE,
					"이 문장은 " + quote.getNextReviewAt() + "에 다시 돌아옵니다. 그때 생각을 남겨 주세요.");
		}

		Reflection saved = body.isEmpty() ? null
				: reflections.save(new Reflection(quote, quote.getUser(), body, quote.getReviewStage()));

		int nextStage = schedule.nextStage(quote.getReviewStage());
		quote.completeReview(nextStage, schedule.nextReviewDate(nextStage, today), schedule.now());

		return new ReflectionOutcome(false, new ReflectionResult(saved == null, saved == null ? null : ReflectionResponse.from(saved),
				quote.getReviewStage(), quote.getReviewCount(), quote.getNextReviewAt()));
	}

	/**
	 * 오늘(KST) 저장한 글귀인가. {@code created_at}은 JPA가 실제 시각으로 찍어 테스트의 고정 시계와 어긋나므로 쓰지 않고,
	 * 간격 반복 상태로 판정한다: 아직 한 번도 곱씹지 않았고(단계 0, 횟수 0) 다음 돌아올 날이 "오늘 저장했을 때의 날"과 같다.
	 */
	private boolean isSavedToday(Quote quote, LocalDate today) {
		return quote.getReviewStage() == 0 && quote.getReviewCount() == 0
				&& quote.getNextReviewAt().equals(schedule.nextReviewDate(0, today));
	}

	/** 저장 당일 첫 생각: 한 번만. 이미 있으면(저장 때 함께 보냈거나 방금 남겼으면) 409. */
	private ReflectionOutcome firstThought(Quote quote, String body) {
		if (reflections.existsByQuoteId(quote.getId())) {
			throw ApiException.conflict(QUOTE_NOT_DUE,
					"첫 생각은 이미 남겼어요. 이 문장은 " + quote.getNextReviewAt() + "에 다시 돌아옵니다.");
		}
		Reflection saved = reflections.save(new Reflection(quote, quote.getUser(), body, 0));
		return new ReflectionOutcome(true, new ReflectionResult(false, ReflectionResponse.from(saved), quote.getReviewStage(),
				quote.getReviewCount(), quote.getNextReviewAt()));
	}

	/** 서비스 결과. {@code firstThought}면 간격 반복은 바뀌지 않았고 컨트롤러가 201로 답한다. */
	public record ReflectionOutcome(boolean firstThought, ReflectionResult result) {
	}

}
