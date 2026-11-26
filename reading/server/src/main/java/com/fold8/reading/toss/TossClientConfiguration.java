package com.fold8.reading.toss;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.http.client.HttpClientSettings;
import org.springframework.boot.ssl.SslBundle;
import org.springframework.boot.ssl.SslBundles;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

/**
 * {@code app.toss.user-client=fake}(기본값)이면 가짜, {@code real}이면 mTLS로 토스 서버 API를 부르는 {@link RealTossUserClient}.
 * <p>
 * mTLS 인증서는 코드에 들어오지 않는다. 운영자가 {@code spring.ssl.bundle.pem.<이름>.keystore.certificate / private-key}로
 * 콘솔에서 받은 PEM 파일 경로를 주고, {@code app.toss.ssl-bundle=<이름>}으로 어느 번들을 쓸지 고른다 (절차: reading/tech/toss-connect.md).
 * HTTP 클라이언트는 JDK {@code HttpClient}를 쓴다 — 의존성 추가 없이 SSL 번들의 {@code SSLContext}를 그대로 받을 수 있어서다.
 * Apache HttpClient 5·Reactor Netty는 지금 필요한 기능(POST 1종)에 비해 의존성이 커 고르지 않았다.
 */
@Configuration(proxyBeanMethods = false)
public class TossClientConfiguration {

	@Bean
	@ConditionalOnProperty(name = "app.toss.user-client", havingValue = "fake", matchIfMissing = true)
	TossUserClient fakeTossUserClient() {
		return new FakeTossUserClient();
	}

	@Bean
	@ConditionalOnProperty(name = "app.toss.user-client", havingValue = "real")
	TossUserClient realTossUserClient(TossProperties properties, RestClient.Builder restClientBuilder, SslBundles sslBundles) {
		return new RealTossUserClient(buildRestClient(properties, restClientBuilder, sslBundles));
	}

	/**
	 * mTLS 인증서(SSL 번들)·주소·제한 시간을 넣은 {@link RestClient}. 번들 이름이 비었거나 등록되지 않았으면 서버 시작 단계에서
	 * 바로 실패시켜, 인증서 없는 {@code real}이 조용히 떠서 첫 사용자 요청에서야 터지는 일을 막는다.
	 * @throws IllegalStateException {@code app.toss.ssl-bundle}이 비었을 때
	 * @throws org.springframework.boot.ssl.NoSuchSslBundleException 그 이름의 번들이 설정에 없을 때
	 */
	static RestClient buildRestClient(TossProperties properties, RestClient.Builder restClientBuilder, SslBundles sslBundles) {
		if (!StringUtils.hasText(properties.sslBundle())) {
			throw new IllegalStateException("app.toss.user-client=real에는 app.toss.ssl-bundle(mTLS 인증서 SSL 번들 이름)이 필요합니다. "
					+ "설정 절차는 reading/tech/toss-connect.md를 보세요.");
		}
		SslBundle bundle = sslBundles.getBundle(properties.sslBundle());
		HttpClientSettings settings = HttpClientSettings.defaults()
				.withTimeouts(properties.connectTimeout(), properties.readTimeout())
				.withSslBundle(bundle);
		ClientHttpRequestFactory requestFactory = ClientHttpRequestFactoryBuilder.jdk().build(settings);
		return restClientBuilder.baseUrl(properties.baseUrl()).requestFactory(requestFactory).build();
	}

}
