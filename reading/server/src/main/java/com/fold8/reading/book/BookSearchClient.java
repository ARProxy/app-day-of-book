package com.fold8.reading.book;

import java.util.List;

/**
 * 외부 책 검색 API (backend-design.md 5절 B4). 어느 서비스를 쓸지는 D-R4에서 정한다.
 * 구현: {@link FakeBookSearchClient}(기본, {@code app.book.search-client=fake}). 실제 구현은 API 키가 나오면 {@code real}로 붙인다.
 * 결과는 {@link BookService}가 {@code books}에 캐시하고 id를 붙여 돌려준다 (저장 요청은 id만 보낸다).
 */
public interface BookSearchClient {

	/** 제목·지은이로 찾는다. 결과가 없으면 빈 목록. 외부 오류는 {@code common.UpstreamException}으로 던진다. */
	List<BookSearchResult> search(String query, int limit);

	/** 외부 API가 준 책 1권. {@code isbn13}이 없을 수도 있다(그러면 제목+지은이로 캐시를 찾는다). */
	record BookSearchResult(String isbn13, String title, String author, String publisher, String coverUrl) {
	}

}
