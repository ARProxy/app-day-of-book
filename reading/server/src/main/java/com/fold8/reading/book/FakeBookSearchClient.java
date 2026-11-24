package com.fold8.reading.book;

import java.util.List;
import java.util.Locale;

/**
 * 테스트·로컬용 가짜. 외부를 부르지 않고 저작권이 만료된 한국 문학 몇 권에서 제목·지은이에 질문이 들어 있는 것을 돌려준다.
 * ISBN은 모두 가짜 값(979로 시작하는 13자리, 검사 숫자 없음)이라 실제 책과 겹치지 않는다.
 * 미니앱 가짜 데이터 모듈(D-I5)이 같은 목록을 쓰면 서버와 바로 맞물린다.
 */
public class FakeBookSearchClient implements BookSearchClient {

	public static final List<BookSearchResult> POOL = List.of(
			new BookSearchResult("9790000000011", "님의 침묵", "한용운", "회동서관", null),
			new BookSearchResult("9790000000028", "하늘과 바람과 별과 시", "윤동주", "정음사", null),
			new BookSearchResult("9790000000035", "진달래꽃", "김소월", "매문사", null),
			new BookSearchResult("9790000000042", "날개", "이상", "조광", null),
			new BookSearchResult("9790000000059", "무정", "이광수", "신문관", null),
			new BookSearchResult("9790000000066", "운수 좋은 날", "현진건", "개벽", null),
			new BookSearchResult("9790000000073", "메밀꽃 필 무렵", "이효석", "조광", null),
			new BookSearchResult(null, "사랑하는 까닭", "한용운", null, null));

	@Override
	public List<BookSearchResult> search(String query, int limit) {
		String needle = query.strip().toLowerCase(Locale.ROOT);
		if (needle.isEmpty()) {
			return List.of();
		}
		return POOL.stream()
				.filter(book -> book.title().toLowerCase(Locale.ROOT).contains(needle)
						|| (book.author() != null && book.author().toLowerCase(Locale.ROOT).contains(needle)))
				.limit(limit)
				.toList();
	}

}
