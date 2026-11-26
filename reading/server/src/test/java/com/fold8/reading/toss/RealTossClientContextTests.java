package com.fold8.reading.toss;

import com.fold8.reading.TestcontainersConfiguration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ssl.SslBundle;
import org.springframework.boot.ssl.SslBundles;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.security.KeyStore;
import java.security.KeyStoreException;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * D-I26: 실제 토스 연결 설정({@code app.toss.user-client=real} + PEM SSL 번들)으로 서버 컨텍스트 전체가 뜨는지 본다.
 * 인증서는 {@link TestMtlsCertificate}가 테스트 안에서 만들고, 운영과 같은 {@code spring.ssl.bundle.pem.toss.keystore.*} 속성으로
 * 넘긴다 (reading/tech/toss-connect.md 2.2절의 환경 변수와 같은 키). 키 파일은 저장소에 없다.
 * <p>
 * 토스 서버와의 실제 핸드셰이크는 여기서 하지 않는다 — 대표가 콘솔 인증서를 받은 뒤 실기기로 확인한다 (toss-connect.md 2.3절).
 * {@link DirtiesContext}: real 클라이언트가 든 컨텍스트가 캐시에 남아 다른 테스트(fake 전제)와 섞이지 않게 닫는다.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = { "app.toss.user-client=real", "app.toss.ssl-bundle=toss" })
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class RealTossClientContextTests {

	private static TestMtlsCertificate certificate;

	@DynamicPropertySource
	static void sslBundle(DynamicPropertyRegistry registry) {
		certificate = TestMtlsCertificate.generate();
		registry.add("spring.ssl.bundle.pem.toss.keystore.certificate", certificate::certificateLocation);
		registry.add("spring.ssl.bundle.pem.toss.keystore.private-key", certificate::privateKeyLocation);
	}

	@AfterAll
	static void deleteCertificate() {
		if (certificate != null) {
			certificate.delete();
		}
	}

	@Autowired
	TossUserClient tossUserClient;

	@Autowired
	SslBundles sslBundles;

	@Test
	void real_설정이면_실제_토스_클라이언트가_뜬다() {
		assertThat(tossUserClient).isInstanceOf(RealTossUserClient.class);
	}

	@Test
	void 번들에_인증서와_개인_키가_실린다() throws KeyStoreException {
		SslBundle bundle = sslBundles.getBundle("toss");
		KeyStore keyStore = bundle.getStores().getKeyStore();

		assertThat(keyStore).isNotNull();
		assertThat(keyStore.size()).isEqualTo(1);
		String alias = keyStore.aliases().nextElement();
		assertThat(keyStore.isKeyEntry(alias)).as("개인 키가 있어야 클라이언트 인증서로 쓸 수 있다").isTrue();
		assertThat(keyStore.getCertificate(alias)).isNotNull();
		assertThat(bundle.createSslContext()).isNotNull();
	}

}
