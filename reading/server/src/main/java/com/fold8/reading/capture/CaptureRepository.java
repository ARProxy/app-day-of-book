package com.fold8.reading.capture;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;

public interface CaptureRepository extends JpaRepository<Capture, Long> {

	/** 사용자당 하루 50장 제한 확인용. */
	long countByUserIdAndCreatedAtGreaterThanEqual(Long userId, Instant since);

}
