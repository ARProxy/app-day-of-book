package com.fold8.reading.common;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

/** 시각은 항상 이 Clock으로 읽는다. 테스트에서 바꿔 끼울 수 있게 빈으로 둔다. */
@Configuration(proxyBeanMethods = false)
public class ClockConfiguration {

	@Bean
	Clock clock() {
		return Clock.systemUTC();
	}

}
