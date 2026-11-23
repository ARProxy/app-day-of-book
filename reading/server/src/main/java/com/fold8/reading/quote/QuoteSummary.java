package com.fold8.reading.quote;

import com.fold8.reading.book.BookSummary;

import java.time.Instant;
import java.time.LocalDate;

/**
 * 글귀 응답 (C1 오늘의 문장, D2 상세 공통).
 * {@code reviewCount}는 곱씹기를 마친 횟수이므로 "N번째로 돌아온 문장"은 {@code reviewCount + 1}로 보여 준다.
 */
public record QuoteSummary(Long id, String text, Integer page, BookSummary book, InputType inputType, int reviewStage,
		int reviewCount, LocalDate nextReviewAt, Instant lastReviewedAt, Instant createdAt) {

	public static QuoteSummary from(Quote quote) {
		return new QuoteSummary(quote.getId(), quote.getText(), quote.getPage(), BookSummary.from(quote.getBook()),
				quote.getInputType(), quote.getReviewStage(), quote.getReviewCount(), quote.getNextReviewAt(),
				quote.getLastReviewedAt(), quote.getCreatedAt());
	}

}
