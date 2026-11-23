package com.fold8.reading.quote;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface QuoteRepository extends JpaRepository<Quote, Long> {

	Optional<Quote> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

	List<Quote> findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long userId);

	/** 오늘 돌아올 문장: next_review_at <= 오늘(KST)인 것 중 가장 오래 기다린 것부터. (user_id, next_review_at) 인덱스를 탄다. */
	@Query("""
			select q from Quote q
			where q.user.id = :userId and q.deletedAt is null and q.nextReviewAt <= :today
			order by q.nextReviewAt asc, q.id asc
			""")
	List<Quote> findDueQuotes(@Param("userId") Long userId, @Param("today") LocalDate today);

}
