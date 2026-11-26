package com.fold8.reading.toss;

import com.fold8.reading.ReadingServerApplication;
import com.fold8.reading.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.ssl.NoSuchSslBundleException;

import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * D-I26: {@code app.toss.user-client=real}인데 mTLS 인증서 번들이 없으면 서버가 **시작하지 않아야** 한다
 * (toss-connect.md 2.2절 "서버가 뜨지 않으면" 항목의 두 경우). 조용히 떠서 첫 사용자 요청에서 터지는 것을 막는 장치가
 * 실제 앱 기동 경로에서도 동작하는지, {@link SpringApplicationBuilder}로 앱을 통째로 띄워 확인한다.
 * <p>
 * {@code @SpringBootTest}는 기동 실패를 단언할 수 없어 쓰지 않았다. 실패 로그("APPLICATION FAILED TO START")가 테스트 출력에
 * 찍히는 것은 의도한 동작이다. Gradle이 켜는 {@code spring.profiles.active=test} 시스템 속성은 여기에도 적용된다.
 */
class RealTossClientMissingBundleTests {

	/**
	 * 설정은 명령줄 인자로 준다. {@code SpringApplicationBuilder.properties()}는 기본값(가장 낮은 우선순위)이어서
	 * {@code application.properties}의 {@code app.toss.user-client=fake}에 덮였고, 서버가 fake로 멀쩡히 떠서 테스트가 한 번 틀렸다.
	 */
	private static void startRealServer(String... extraArgs) {
		String[] args = Stream.concat(Stream.of("--server.port=0", "--app.toss.user-client=real"), Stream.of(extraArgs))
				.toArray(String[]::new);
		new SpringApplicationBuilder(ReadingServerApplication.class, TestcontainersConfiguration.class).run(args).close();
	}

	@Test
	void 번들_이름이_비면_서버가_시작하지_않는다() {
		assertThatThrownBy(() -> startRealServer())
				.rootCause()
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("app.toss.ssl-bundle");
	}

	@Test
	void 번들_이름이_설정에_없으면_서버가_시작하지_않는다() {
		assertThatThrownBy(() -> startRealServer("--app.toss.ssl-bundle=toss"))
				.rootCause()
				.isInstanceOf(NoSuchSslBundleException.class);
	}

}
