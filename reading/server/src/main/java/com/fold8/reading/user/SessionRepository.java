package com.fold8.reading.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface SessionRepository extends JpaRepository<Session, Long> {

	Optional<Session> findByTokenHash(String tokenHash);

	/** 인증 필터용: 만료되지 않은 세션과 사용자를 한 번에 읽는다 (요청마다 돌아서 조인 1회로 끝낸다). */
	@Query("select s from Session s join fetch s.user where s.tokenHash = :tokenHash and s.expiresAt > :now")
	Optional<Session> findActiveByTokenHash(@Param("tokenHash") String tokenHash, @Param("now") Instant now);

	/**
	 * 만료 세션 정리용 벌크 삭제. {@link Session#isExpired}·{@link #findActiveByTokenHash}와 같은 경계({@code expires_at <= now}).
	 * <p>
	 * 파생 메서드({@code deleteByExpiresAtLessThanEqual})는 행을 전부 읽어 하나씩 지우므로 세션이 많으면 메모리와 쿼리 수가 늘어난다.
	 * JPQL 벌크 삭제는 DELETE 한 문장으로 끝난다. 영속성 컨텍스트에 남은 Session을 안 보도록 실행 뒤 비운다.
	 * 호출하는 쪽에 트랜잭션이 있어야 한다.
	 */
	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("delete from Session s where s.expiresAt <= :now")
	int deleteAllExpired(@Param("now") Instant now);

	long countByUserId(Long userId);

}
