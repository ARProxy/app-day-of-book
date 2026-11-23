package com.fold8.reading.quote;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** {@code app.prompt.generator=fake}와 함께 쓴다 (그래야 기본 {@code fixed} 빈이 만들어지지 않는다). */
@TestConfiguration(proxyBeanMethods = false)
public class FakePromptConfiguration {

	@Bean
	@Primary
	FakePromptGenerator fakePromptGenerator() {
		return new FakePromptGenerator();
	}

}
