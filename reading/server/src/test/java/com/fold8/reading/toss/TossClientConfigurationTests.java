package com.fold8.reading.toss;

import org.junit.jupiter.api.Test;
import org.springframework.boot.ssl.DefaultSslBundleRegistry;
import org.springframework.boot.ssl.NoSuchSslBundleException;
import org.springframework.boot.ssl.SslBundle;
import org.springframework.boot.ssl.SslStoreBundle;
import org.springframework.web.client.RestClient;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * {@code real} 구현의 mTLS 인증서 주입 지점. 실제 인증서는 없으므로 "번들이 없으면 시작 단계에서 실패"와 "번들이 있으면 그 번들로
 * 클라이언트를 만든다"까지만 본다. 실제 토스 서버와의 핸드셰이크는 대표가 인증서를 받은 뒤 확인한다 (reading/tech/toss-connect.md).
 * 앱 컨텍스트 전체에서의 동작은 {@link RealTossClientContextTests}(PEM 번들로 기동)와 {@link RealTossClientMissingBundleTests}
 * (번들 없이 기동 실패)가 본다 (D-I26).
 */
class TossClientConfigurationTests {

	private static TossProperties real(String sslBundle) {
		return new TossProperties("real", null, sslBundle, Duration.ofSeconds(1), Duration.ofSeconds(2));
	}

	@Test
	void 번들_이름이_비면_설정_오류로_바로_실패한다() {
		assertThatThrownBy(() -> TossClientConfiguration.buildRestClient(real(null), RestClient.builder(),
				new DefaultSslBundleRegistry())).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("app.toss.ssl-bundle");
		assertThatThrownBy(() -> TossClientConfiguration.buildRestClient(real("  "), RestClient.builder(),
				new DefaultSslBundleRegistry())).isInstanceOf(IllegalStateException.class);
	}

	@Test
	void 등록되지_않은_번들_이름이면_실패한다() {
		assertThatThrownBy(() -> TossClientConfiguration.buildRestClient(real("toss"), RestClient.builder(),
				new DefaultSslBundleRegistry())).isInstanceOf(NoSuchSslBundleException.class);
	}

	@Test
	void 번들이_있으면_그_번들로_클라이언트를_만든다() {
		SslBundle bundle = SslBundle.of(SslStoreBundle.NONE);
		RestClient client = TossClientConfiguration.buildRestClient(real("toss"), RestClient.builder(),
				new DefaultSslBundleRegistry("toss", bundle));

		assertThat(client).isNotNull();
	}

	@Test
	void 기본값은_fake_토스_주소_3초_5초() {
		TossProperties defaults = new TossProperties(null, null, null, null, null);

		assertThat(defaults.userClient()).isEqualTo("fake");
		assertThat(defaults.baseUrl()).isEqualTo("https://apps-in-toss-api.toss.im");
		assertThat(defaults.sslBundle()).isNull();
		assertThat(defaults.connectTimeout()).isEqualTo(Duration.ofSeconds(3));
		assertThat(defaults.readTimeout()).isEqualTo(Duration.ofSeconds(5));
	}

}
