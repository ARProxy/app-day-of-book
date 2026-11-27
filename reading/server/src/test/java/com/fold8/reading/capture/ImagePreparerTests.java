package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.HighlightDetector;
import com.fold8.reading.capture.detect.ImageBytes;
import com.fold8.reading.capture.detect.PixelRect;
import com.fold8.reading.capture.detect.SyntheticPage;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 전처리(장축 축소·픽셀 상한·알파 제거)와 메모리 전용 인코딩. Spring 없이 돈다. */
class ImagePreparerTests {

	private final ImagePreparer preparer = new ImagePreparer(2000, 50_000_000L);

	@Test
	void 장축이_상한_이하면_그대로_두고_원본_바이트와_형식을_돌려준다() {
		byte[] png = SyntheticPage.builder(800, 600).png();

		ImagePreparer.Prepared prepared = preparer.prepare(png);

		assertThat(prepared.scaled()).isFalse();
		assertThat(prepared.width()).isEqualTo(800);
		assertThat(prepared.height()).isEqualTo(600);
		assertThat(prepared.bytes()).isSameAs(png);
		assertThat(prepared.mediaType()).isEqualTo("image/png");

		byte[] jpeg = SyntheticPage.builder(2000, 1000).jpeg(0.8f);
		assertThat(preparer.prepare(jpeg).mediaType()).isEqualTo("image/jpeg");
		assertThat(preparer.prepare(jpeg).scaled()).isFalse();
	}

	@Test
	void 장축이_상한을_넘으면_비율을_지켜_줄이고_JPEG로_다시_인코딩한다_세로_사진_포함() {
		ImagePreparer.Prepared landscape = preparer.prepare(SyntheticPage.builder(4000, 3000).png());
		assertThat(landscape.scaled()).isTrue();
		assertThat(landscape.width()).isEqualTo(2000);
		assertThat(landscape.height()).isEqualTo(1500);
		assertThat(landscape.originalWidth()).isEqualTo(4000);
		assertThat(landscape.originalHeight()).isEqualTo(3000);
		assertThat(landscape.mediaType()).isEqualTo("image/jpeg");
		// OCR에 보낼 바이트를 다시 읽으면 줄인 크기와 같다
		BufferedImage reread = ImageBytes.decode(landscape.bytes());
		assertThat(reread.getWidth()).isEqualTo(2000);
		assertThat(reread.getHeight()).isEqualTo(1500);

		ImagePreparer.Prepared portrait = preparer.prepare(SyntheticPage.builder(2100, 4200).png());
		assertThat(portrait.width()).isEqualTo(1000);
		assertThat(portrait.height()).isEqualTo(2000);

		// 2001px처럼 살짝 넘는 것도 줄인다
		assertThat(preparer.prepare(SyntheticPage.builder(2001, 100).png()).width()).isEqualTo(2000);
	}

	@Test
	void 줄인_이미지에서도_형광_영역이_같은_비율의_자리에_있다() {
		SyntheticPage.Builder page = SyntheticPage.builder(4000, 3000).highlight(2, 400, 2400, SyntheticPage.YELLOW);
		PixelRect original = page.highlightRects().get(0);

		ImagePreparer.Prepared prepared = preparer.prepare(page.png());
		List<PixelRect> found = new HighlightDetector().detect(prepared.image());

		assertThat(found).hasSize(1);
		PixelRect r = found.get(0);
		assertThat(r.x()).isCloseTo(original.x() / 2, org.assertj.core.data.Offset.offset(2));
		assertThat(r.y()).isCloseTo(original.y() / 2, org.assertj.core.data.Offset.offset(2));
		assertThat(r.width()).isCloseTo(original.width() / 2, org.assertj.core.data.Offset.offset(4));
		assertThat(r.height()).isCloseTo(original.height() / 2, org.assertj.core.data.Offset.offset(4));
	}

	@Test
	void 알파가_있는_PNG는_줄일_때_흰_바탕에_얹어_RGB가_된다() {
		BufferedImage argb = new BufferedImage(3000, 300, BufferedImage.TYPE_INT_ARGB);
		Graphics2D g = argb.createGraphics();
		g.setColor(Color.BLACK);
		g.fillRect(100, 100, 2000, 50);
		g.dispose();
		byte[] png = SyntheticPage.encode(argb, "png", null);

		ImagePreparer.Prepared prepared = preparer.prepare(png);

		assertThat(prepared.image().getType()).isEqualTo(BufferedImage.TYPE_INT_RGB);
		assertThat(prepared.image().getRGB(5, 5) & 0xFFFFFF).isEqualTo(0xFFFFFF);
		assertThat(prepared.image().getRGB(500, 80) & 0xFFFFFF).isEqualTo(0x000000);
	}

	@Test
	void 픽셀_수가_상한을_넘는_헤더는_본문을_읽기_전에_ImageTooLargeException() {
		byte[] bomb = CaptureApiTests.pngHeaderOnly(20_000, 20_000);

		assertThatThrownBy(() -> preparer.prepare(bomb)).isInstanceOf(ImageBytes.ImageTooLargeException.class);
		// 같은 "헤더만 있는" 파일을 상한 안의 크기로 만들면 헤더는 통과하고 본문이 없어 "읽을 수 없는 이미지"가 된다
		// — 위에서 거른 것이 본문 디코딩이 아니라 헤더 단계였다는 증거. (4억 픽셀 헤더에 상한을 풀어 보는 방식은 디코더가
		// 1.2GB를 할당하려다 OutOfMemoryError가 날 수 있어 쓰지 않는다)
		byte[] smallHeaderOnly = CaptureApiTests.pngHeaderOnly(100, 100);
		assertThatThrownBy(() -> new ImagePreparer(2000, 1_000).prepare(smallHeaderOnly))
				.isInstanceOf(ImageBytes.ImageTooLargeException.class);
		assertThatThrownBy(() -> preparer.prepare(smallHeaderOnly))
				.isInstanceOf(IllegalArgumentException.class)
				.isNotInstanceOf(ImageBytes.ImageTooLargeException.class);
	}

	@Test
	void 읽을_수_없는_바이트와_빈_바이트는_IllegalArgumentException() {
		assertThatThrownBy(() -> preparer.prepare(new byte[] { 1, 2, 3, 4 })).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> preparer.prepare(new byte[0])).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> preparer.prepare(null)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new ImagePreparer(0, 1)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void 디코딩_축소_JPEG_인코딩_어디서도_ImageIO_파일_캐시를_쓰지_않는다() throws IOException {
		// MarkedWordFinderTests와 같은 방법: 파일 캐시를 강제로 켜고 캐시 폴더를 지운다. 어디서든 파일 캐시를 쓰면 실패한다
		boolean useCacheBefore = ImageIO.getUseCache();
		File cacheDirBefore = ImageIO.getCacheDirectory();
		Path cacheDir = Files.createTempDirectory("imageio-cache-must-not-be-used");
		try {
			ImageIO.setUseCache(true);
			ImageIO.setCacheDirectory(cacheDir.toFile());
			Files.delete(cacheDir);

			ImagePreparer.Prepared prepared = preparer.prepare(SyntheticPage.builder(4000, 3000).png());
			assertThat(prepared.scaled()).isTrue();
			assertThat(ImageBytes.decode(prepared.bytes()).getWidth()).isEqualTo(2000);
			assertThat(Files.notExists(cacheDir)).isTrue();
		}
		finally {
			ImageIO.setUseCache(useCacheBefore);
			ImageIO.setCacheDirectory(cacheDirBefore);
			Files.deleteIfExists(cacheDir);
		}
	}

}
