package com.fold8.reading.common;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * 사용자 쪽 "날짜"는 모두 Asia/Seoul 기준이다 (DB 시각은 UTC).
 * 예: UTC 2026-11-23T15:00:00Z는 한국에서 11월 24일 0시이므로 오늘은 24일이다.
 */
public final class KoreaTime {

	public static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

	private KoreaTime() {
	}

	/** 한국 기준 오늘 날짜. */
	public static LocalDate today(Clock clock) {
		return LocalDate.ofInstant(clock.instant(), ZONE);
	}

	/** 한국 날짜의 0시를 UTC 시각으로. "오늘 한 일" 범위 조회의 시작점. */
	public static Instant startOfDay(LocalDate date) {
		return date.atStartOfDay(ZONE).toInstant();
	}

}
