package com.fold8.reading.toss;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FakeTossUserClientTests {

	private final FakeTossUserClient client = new FakeTossUserClient();

	@Test
	void 코드마다_다르지만_anonKey는_같다() {
		String a = FakeTossUserClient.authCodeFor("user-1");
		String b = FakeTossUserClient.authCodeFor("user-1");

		assertThat(a).isNotEqualTo(b);
		assertThat(client.exchangeAnonKey(a)).isEqualTo("user-1");
		assertThat(client.exchangeAnonKey(b)).isEqualTo("user-1");
	}

	@Test
	void 같은_코드는_한_번만() {
		String code = FakeTossUserClient.authCodeFor("user-2");
		client.exchangeAnonKey(code);

		assertThatThrownBy(() -> client.exchangeAnonKey(code)).isInstanceOf(TossAuthException.class)
				.extracting("errorCode").isEqualTo(FakeTossUserClient.INVALID_CODE);
	}

	@Test
	void 형식이_다르면_거절() {
		assertThatThrownBy(() -> client.exchangeAnonKey(null)).isInstanceOf(TossAuthException.class);
		assertThatThrownBy(() -> client.exchangeAnonKey("")).isInstanceOf(TossAuthException.class);
		assertThatThrownBy(() -> client.exchangeAnonKey("fake:")).isInstanceOf(TossAuthException.class);
		assertThatThrownBy(() -> client.exchangeAnonKey("fake:#x")).isInstanceOf(TossAuthException.class);
		assertThatThrownBy(() -> client.exchangeAnonKey("real-code")).isInstanceOf(TossAuthException.class);
	}

}
