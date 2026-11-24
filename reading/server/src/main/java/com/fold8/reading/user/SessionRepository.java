package com.fold8.reading.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface SessionRepository extends JpaRepository<Session, Long> {

	Optional<Session> findByTokenHash(String tokenHash);

	/** 인증 필터용: 만료되지 않은 세션과 사용자를 한 번에 읽는다 (요청마다 돌아서 조인 1회로 끝낸다). */
	@Query("select s from Session s join fetch s.user where s.tokenHash = :tokenHash and s.expiresAt > :now")
	Optional<Session> findActiveByTokenHash(@Param("tokenHash") String tokenHash, @Param("now") Instant now);

	/** 만료 세션 정리용. {@link Session#isExpired}·{@link #findActiveByTokenHash}와 같은 경계({@code expires_at <= now}). */
	long deleteByExpiresAtLessThanEqual(Instant now);

	long countByUserId(Long userId);

}
