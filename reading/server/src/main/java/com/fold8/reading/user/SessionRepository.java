package com.fold8.reading.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Optional;

public interface SessionRepository extends JpaRepository<Session, Long> {

	Optional<Session> findByTokenHash(String tokenHash);

	long deleteByExpiresAtBefore(Instant now);

}
