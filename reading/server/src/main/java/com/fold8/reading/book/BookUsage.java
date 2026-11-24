package com.fold8.reading.book;

import java.time.Instant;

/**
 * 내 글귀가 붙어 있는 책 1권과 글귀 수 ({@code GET /api/books/mine} D3, {@code /api/books/recent} B4).
 * JPQL 생성자 표현식으로 바로 만든다 (지운 글귀는 세지 않는다). {@code count()}가 Long을 주므로 박싱 타입으로 받는다.
 */
public record BookUsage(Long id, String title, String author, String publisher, String coverUrl, Long quoteCount,
		Instant lastQuoteAt) {
}
