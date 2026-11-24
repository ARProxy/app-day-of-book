package com.fold8.reading.home;

import com.fold8.reading.book.BookSummary;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.review.TodayResponse;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * {@code GET /api/home} (D1).
 * <ul>
 * <li>{@code today}: 맨 위 카드. {@code GET /api/today}와 같은 값 (QUOTE·DONE·STARTER·NONE)</li>
 * <li>{@code recentQuotes}: 최근 저장한 문장 (새것부터 최대 5개). "님의 침묵 · 생각 3개 · 12월 14일에 돌아와요"</li>
 * <li>{@code notification}: 알림 상태. 꺼져 있거나 거절했으면 찜하기 안내 배너를 보인다</li>
 * </ul>
 */
public record HomeResponse(TodayResponse today, List<RecentQuote> recentQuotes, NotificationStatus notification) {

	public record RecentQuote(Long id, String text, BookSummary book, long reflectionCount, LocalDate nextReviewAt,
			Instant createdAt) {

		public static RecentQuote from(Quote quote, long reflectionCount) {
			return new RecentQuote(quote.getId(), quote.getText(), BookSummary.from(quote.getBook()), reflectionCount,
					quote.getNextReviewAt(), quote.getCreatedAt());
		}

	}

	/** {@code notifyTime}이 null이면 알림 끔. {@code notifyAgreed}는 동의했고 철회하지 않음. */
	public record NotificationStatus(LocalTime notifyTime, boolean notifyAgreed) {
	}

}
