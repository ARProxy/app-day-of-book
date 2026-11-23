package com.fold8.reading.quote;

import com.fold8.reading.common.ApiException;
import com.fold8.reading.reflection.Reflection;
import com.fold8.reading.reflection.ReflectionRepository;
import com.fold8.reading.reflection.ReflectionResponse;
import com.fold8.reading.review.ReviewSchedule;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * 글귀 조회와 곱씹기 질문 (backend-design.md 5·7절, D2·C2 화면).
 * <p>
 * 메서드에 @Transactional을 두지 않는다. 질문 캐시 저장의 유일 제약 충돌을 잡아 다시 읽어야 하는데 바깥 트랜잭션이 있으면
 * rollback-only가 되기 때문. 책은 fetch join으로 함께 읽어 트랜잭션 밖에서도 안전하다.
 */
@Service
public class QuoteService {

	public static final String QUOTE_NOT_FOUND = "QUOTE_NOT_FOUND";

	/** 질문 생성기에 넘기는 이전 생각 수 (r3-ai.md 6.1절 제안: 최근 2개). */
	static final int PREVIOUS_REFLECTIONS_FOR_PROMPT = 2;

	private final QuoteRepository quotes;

	private final ReflectionRepository reflections;

	private final QuotePromptRepository prompts;

	private final PromptGenerator generator;

	private final FixedPoolPromptGenerator fallback;

	private final ReviewSchedule schedule;

	public QuoteService(QuoteRepository quotes, ReflectionRepository reflections, QuotePromptRepository prompts,
			PromptGenerator generator, FixedPoolPromptGenerator fallback, ReviewSchedule schedule) {
		this.quotes = quotes;
		this.reflections = reflections;
		this.prompts = prompts;
		this.generator = generator;
		this.fallback = fallback;
		this.schedule = schedule;
	}

	/** 내 글귀 1개(책 포함). 없거나 남의 것이면 404 {@code QUOTE_NOT_FOUND} (둘을 구분하지 않는다). */
	public Quote ownedQuote(Long userId, Long quoteId) {
		return quotes.findOwnedWithBook(quoteId, userId)
				.orElseThrow(() -> ApiException.notFound(QUOTE_NOT_FOUND, "글귀를 찾을 수 없습니다."));
	}

	/** D2: 글귀 + 생각 타임라인(오래된 순) + 다음 돌아올 날. */
	public QuoteDetailResponse detail(Long userId, Long quoteId) {
		Quote quote = ownedQuote(userId, quoteId);
		List<ReflectionResponse> timeline = reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId()).stream()
				.map(ReflectionResponse::from)
				.toList();
		return new QuoteDetailResponse(QuoteSummary.from(quote), timeline);
	}

	/** C2: 지금 단계의 곱씹기 질문. (quote_id, review_stage) 캐시가 있으면 그대로, 없으면 생성해서 저장한다. */
	public PromptResponse prompt(Long userId, Long quoteId) {
		Quote quote = ownedQuote(userId, quoteId);
		int stage = quote.getReviewStage();
		schedule.requireValidStage(stage);

		Optional<QuotePrompt> cached = prompts.findByQuoteIdAndReviewStage(quote.getId(), stage);
		if (cached.isPresent()) {
			return PromptResponse.from(quote.getId(), cached.get());
		}

		PromptGenerator.PromptRequest request = buildRequest(quote);
		PromptGenerator.GeneratedPrompt generated = generator.generate(request)
				.orElseGet(() -> fallback.generate(request).orElseThrow());
		QuotePrompt saved;
		try {
			saved = prompts.save(new QuotePrompt(quote, stage, generated.question(), generated.model()));
		}
		catch (DataIntegrityViolationException raced) {
			// 같은 글귀를 거의 동시에 두 번 열었다: 먼저 저장된 질문을 쓴다.
			saved = prompts.findByQuoteIdAndReviewStage(quote.getId(), stage).orElseThrow(() -> raced);
		}
		return PromptResponse.from(quote.getId(), saved);
	}

	private PromptGenerator.PromptRequest buildRequest(Quote quote) {
		List<Reflection> all = reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId());
		List<String> recent = all.subList(Math.max(0, all.size() - PREVIOUS_REFLECTIONS_FOR_PROMPT), all.size()).stream()
				.map(Reflection::getBody)
				.toList();
		String title = quote.getBook() == null ? null : quote.getBook().getTitle();
		String author = quote.getBook() == null ? null : quote.getBook().getAuthor();
		return new PromptGenerator.PromptRequest(quote.getId(), quote.getText(), title, author, quote.getReviewStage(),
				recent);
	}

}
