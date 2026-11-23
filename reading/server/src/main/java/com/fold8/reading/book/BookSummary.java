package com.fold8.reading.book;

/** 글귀 응답에 붙는 책 정보. 엔티티를 그대로 내보내지 않는다. */
public record BookSummary(Long id, String title, String author) {

	public static BookSummary from(Book book) {
		return book == null ? null : new BookSummary(book.getId(), book.getTitle(), book.getAuthor());
	}

}
