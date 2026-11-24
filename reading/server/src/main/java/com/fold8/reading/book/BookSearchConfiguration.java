package com.fold8.reading.book;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * {@code app.book.search-client=fake}(기본값)이면 가짜를 쓴다.
 * 실제 구현은 책 검색 API(D-R4)와 키가 정해진 뒤 {@code real} 값으로 붙인다 (RestClient).
 */
@Configuration(proxyBeanMethods = false)
public class BookSearchConfiguration {

	@Bean
	@ConditionalOnProperty(name = "app.book.search-client", havingValue = "fake", matchIfMissing = true)
	BookSearchClient fakeBookSearchClient() {
		return new FakeBookSearchClient();
	}

}
