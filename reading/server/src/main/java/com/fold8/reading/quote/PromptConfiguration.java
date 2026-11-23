package com.fold8.reading.quote;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

/**
 * {@code app.prompt.generator=fixed}(기본값)이면 정해진 질문 풀을 쓴다.
 * 테스트는 {@code fake}로 바꾸고 가짜 빈을 직접 넣는다. LLM 구현은 대표 결정 뒤 {@code llm} 값으로 붙인다.
 * {@link FixedPoolPromptGenerator}는 어느 값에서든 폴백으로 쓰이므로 항상 빈으로 둔다.
 */
@Configuration(proxyBeanMethods = false)
public class PromptConfiguration {

	@Bean
	FixedPoolPromptGenerator fixedPoolPromptGenerator() {
		return new FixedPoolPromptGenerator();
	}

	@Bean
	@Primary
	@ConditionalOnProperty(name = "app.prompt.generator", havingValue = "fixed", matchIfMissing = true)
	PromptGenerator promptGenerator(FixedPoolPromptGenerator fixed) {
		return fixed;
	}

}
