package com.fold8.reading.toss;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * {@code app.toss.user-client=fake}(기본값)이면 가짜를 쓴다.
 * 실제 mTLS 구현은 인증서가 발급된 뒤 {@code real} 값으로 붙인다 (SSL Bundle + RestClient).
 */
@Configuration(proxyBeanMethods = false)
public class TossClientConfiguration {

	@Bean
	@ConditionalOnProperty(name = "app.toss.user-client", havingValue = "fake", matchIfMissing = true)
	TossUserClient fakeTossUserClient() {
		return new FakeTossUserClient();
	}

}
