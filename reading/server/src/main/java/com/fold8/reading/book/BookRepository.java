package com.fold8.reading.book;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BookRepository extends JpaRepository<Book, Long> {

	Optional<Book> findByIsbn13(String isbn13);

	/** ISBN이 없는 책은 제목+지은이(콜레이션 ai_ci라 대소문자 무시)로 같은 책을 찾는다. 여럿이면 먼저 만든 것. */
	Optional<Book> findFirstByIsbn13IsNullAndTitleAndAuthorOrderByIdAsc(String title, String author);

	/**
	 * B4 최근 책: 내 글귀(지운 것 제외)가 가장 최근에 붙은 책부터.
	 * 집계 별칭에 Pageable 정렬을 얹으면 Spring Data가 루트 별칭을 붙여 깨질 수 있어 order by를 쿼리에 직접 쓴다.
	 */
	@Query("""
			select new com.fold8.reading.book.BookUsage(b.id, b.title, b.author, b.publisher, b.coverUrl, count(q), max(q.createdAt))
			from Quote q join q.book b
			where q.user.id = :userId and q.deletedAt is null
			group by b.id, b.title, b.author, b.publisher, b.coverUrl
			order by max(q.createdAt) desc, b.id desc
			""")
	List<BookUsage> findRecentUsageByUser(@Param("userId") Long userId, Limit limit);

	/** D3 책별 모아 보기: 글귀가 많은 책부터 전부. */
	@Query("""
			select new com.fold8.reading.book.BookUsage(b.id, b.title, b.author, b.publisher, b.coverUrl, count(q), max(q.createdAt))
			from Quote q join q.book b
			where q.user.id = :userId and q.deletedAt is null
			group by b.id, b.title, b.author, b.publisher, b.coverUrl
			order by count(q) desc, max(q.createdAt) desc, b.id desc
			""")
	List<BookUsage> findAllUsageByUser(@Param("userId") Long userId);

}
