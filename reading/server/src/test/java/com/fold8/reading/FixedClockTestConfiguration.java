package com.fold8.reading;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

/** 서버 Clock 빈을 2026-11-24 12:00 KST (= 03:00 UTC)로 고정한다. 날짜 경계를 지나는 실행에도 테스트 결과가 같다. */
@TestConfiguration(proxyBeanMethods = false)
public class FixedClockTestConfiguration {

	public static final Instant FIXED_NOW = Instant.parse("2026-11-24T03:00:00Z");

	@Bean
	@Primary
	Clock fixedClock() {
		return Clock.fixed(FIXED_NOW, ZoneOffset.UTC);
	}

}
