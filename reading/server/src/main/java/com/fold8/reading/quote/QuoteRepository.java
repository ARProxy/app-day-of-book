package com.fold8.reading.quote;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface QuoteRepository extends JpaRepository<Quote, Long> {

	Optional<Quote> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

	/** 내 글귀 1개를 책과 함께. 트랜잭션 밖에서도 책 제목을 읽을 수 있게 fetch join. 없거나 남의 것이면 empty. */
	@Query("""
			select q from Quote q left join fetch q.book
			where q.id = :id and q.user.id = :userId and q.deletedAt is null
			""")
	Optional<Quote> findOwnedWithBook(@Param("id") Long id, @Param("userId") Long userId);

	List<Quote> findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long userId);

	/** D1 홈의 최근 저장한 문장: 새것부터, 책과 함께. */
	@Query("""
			select q from Quote q left join fetch q.book
			where q.user.id = :userId and q.deletedAt is null
			order by q.createdAt desc, q.id desc
			""")
	List<Quote> findRecentWithBook(@Param("userId") Long userId, Limit limit);

	/** 글귀별 생각 수 (홈 목록의 "생각 N개"). 결과 행: [quoteId, count]. */
	@Query("""
			select r.quote.id, count(r) from Reflection r
			where r.quote.id in :quoteIds
			group by r.quote.id
			""")
	List<Object[]> countReflectionsByQuoteIds(@Param("quoteIds") Collection<Long> quoteIds);

	/** 책을 붙이지 않은 내 글귀 수 (D3). */
	long countByUserIdAndBookIsNullAndDeletedAtIsNull(Long userId);

	/** 오늘 돌아올 문장: next_review_at <= 오늘(KST)인 것 중 가장 오래 기다린 것부터. (user_id, next_review_at) 인덱스를 탄다. */
	@Query("""
			select q from Quote q
			where q.user.id = :userId and q.deletedAt is null and q.nextReviewAt <= :today
			order by q.nextReviewAt asc, q.id asc
			""")
	List<Quote> findDueQuotes(@Param("userId") Long userId, @Param("today") LocalDate today);

	/** 오늘(KST 0시 이후) 곱씹기를 마친 글귀 중 가장 최근 것. 있으면 오늘의 곱씹기는 끝난 상태다. */
	Optional<Quote> findFirstByUserIdAndDeletedAtIsNullAndLastReviewedAtGreaterThanEqualOrderByLastReviewedAtDesc(
			Long userId, Instant since);

}
