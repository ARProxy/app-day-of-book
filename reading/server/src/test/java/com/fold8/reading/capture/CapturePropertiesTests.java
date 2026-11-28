package com.fold8.reading.capture;

import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

import static org.assertj.core.api.Assertions.assertThat;

/** D-I30: 413 안내 문구는 설정값에서 만든다. 기본값도 함께 고정한다. Spring 없이 돈다. */
class CapturePropertiesTests {

	@Test
	void 기본값_픽셀_상한은_2천5백만이고_바이트_상한은_10MB() {
		CaptureProperties defaults = new CaptureProperties(null, 0, 0, 0);

		assertThat(defaults.maxPixels()).isEqualTo(25_000_000L);
		assertThat(defaults.maxImageBytes()).isEqualTo(DataSize.ofMegabytes(10));
		assertThat(defaults.maxLongSide()).isEqualTo(2_000);
		assertThat(defaults.dailyLimit()).isEqualTo(50);
		assertThat(defaults.imageTooLargeMessage()).isEqualTo("이미지는 10MB까지 올릴 수 있습니다.");
	}

	@Test
	void 바이트_상한을_바꾸면_안내_문구의_숫자가_따라간다() {
		assertThat(new CaptureProperties(DataSize.ofMegabytes(3), 1, 1, 1).imageTooLargeMessage())
				.isEqualTo("이미지는 3MB까지 올릴 수 있습니다.");
		assertThat(new CaptureProperties(DataSize.ofMegabytes(20), 1, 1, 1).imageTooLargeMessage())
				.isEqualTo("이미지는 20MB까지 올릴 수 있습니다.")
				.doesNotContain("10MB");
	}

	@Test
	void MB로_딱_떨어지지_않으면_KB_그것도_아니면_바이트로_적는다() {
		assertThat(new CaptureProperties(DataSize.ofKilobytes(1_536), 1, 1, 1).imageTooLargeMessage())
				.isEqualTo("이미지는 1536KB까지 올릴 수 있습니다.");
		assertThat(new CaptureProperties(DataSize.ofBytes(1_000), 1, 1, 1).imageTooLargeMessage())
				.isEqualTo("이미지는 1000B까지 올릴 수 있습니다.");
	}

}
