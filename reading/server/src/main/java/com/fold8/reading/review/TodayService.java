package com.fold8.reading.review;

import com.fold8.reading.common.KoreaTime;
import com.fold8.reading.quote.FixedPoolPromptGenerator;
import com.fold8.reading.quote.PromptGenerator;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuoteRepository;
import com.fold8.reading.quote.QuoteSummary;
import com.fold8.reading.quote.StarterQuote;
import com.fold8.reading.quote.StarterQuoteRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 오늘의 문장 고르기 (backend-design.md 7.1절).
 * 하루에 한 문장만 돌아온다: 오늘 이미 마쳤으면 DONE, 아니면 가장 오래 기다린 글귀, 없으면 시작 묶음.
 * 안 열고 지나간 글귀는 next_review_at이 그대로라 다음날 다시 후보가 된다.
 */
@Service
public class TodayService {

	private final QuoteRepository quotes;

	private final StarterQuoteRepository starterQuotes;

	private final FixedPoolPromptGenerator starterPrompts;

	private final ReviewSchedule schedule;

	public TodayService(QuoteRepository quotes, StarterQuoteRepository starterQuotes,
			FixedPoolPromptGenerator starterPrompts, ReviewSchedule schedule) {
		this.quotes = quotes;
		this.starterQuotes = starterQuotes;
		this.starterPrompts = starterPrompts;
		this.schedule = schedule;
	}

	@Transactional(readOnly = true)
	public TodayResponse today(Long userId) {
		LocalDate today = schedule.today();

		Optional<Quote> doneToday = quotes
				.findFirstByUserIdAndDeletedAtIsNullAndLastReviewedAtGreaterThanEqualOrderByLastReviewedAtDesc(userId,
						KoreaTime.startOfDay(today));
		if (doneToday.isPresent()) {
			return new TodayResponse(today, TodayResponse.Kind.DONE, QuoteSummary.from(doneToday.get()), null);
		}

		List<Quote> due = quotes.findDueQuotes(userId, today);
		if (!due.isEmpty()) {
			return new TodayResponse(today, TodayResponse.Kind.QUOTE, QuoteSummary.from(due.getFirst()), null);
		}

		return starter(userId, today)
				.map(starter -> new TodayResponse(today, TodayResponse.Kind.STARTER, null, starter))
				.orElseGet(() -> new TodayResponse(today, TodayResponse.Kind.NONE, null, null));
	}

	/** 한국 기준 오늘. */
	public LocalDate today() {
		return schedule.today();
	}

	/** 시작 묶음에서 (사용자, 날짜)로 결정적으로 1개. 같은 날 다시 열어도 같은 문장이 나온다. A1·A2 {@code GET /api/starter}도 쓴다. */
	@Transactional(readOnly = true)
	public Optional<TodayResponse.Starter> starter(Long userId, LocalDate today) {
		long count = starterQuotes.count();
		if (count == 0) {
			return Optional.empty();
		}
		int index = (int) Math.floorMod(userId * 31 + today.toEpochDay(), count);
		// id 정렬을 명시한다. MySQL은 ORDER BY 없는 LIMIT의 순서를 보장하지 않아 같은 날 다른 문장이 나올 수 있다.
		return starterQuotes.findAll(PageRequest.of(index, 1, Sort.by("id"))).stream().findFirst().map(this::toStarter);
	}

	private TodayResponse.Starter toStarter(StarterQuote starter) {
		String question = starterPrompts
				.generate(new PromptGenerator.PromptRequest(starter.getId(), starter.getText(), starter.getWork(),
						starter.getAuthor(), 0, List.of()))
				.map(PromptGenerator.GeneratedPrompt::question)
				.orElse(null);
		return new TodayResponse.Starter(starter.getId(), starter.getText(), starter.getAuthor(), starter.getWork(),
				question);
	}

}
