package com.fold8.reading.book;

/** 책 검색·최근 책 응답의 책 1권 ({@code GET /api/books}, {@code /api/books/recent}). {@code id}를 글귀 저장에 보낸다. */
public record BookResponse(Long id, String title, String author, String publisher, String coverUrl, BookSource source) {

	public static BookResponse from(Book book) {
		return new BookResponse(book.getId(), book.getTitle(), book.getAuthor(), book.getPublisher(), book.getCoverUrl(),
				book.getSource());
	}

}
