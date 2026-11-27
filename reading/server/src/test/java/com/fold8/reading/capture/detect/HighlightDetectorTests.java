package com.fold8.reading.capture.detect;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

/** 합성 이미지로 형광 영역 감지를 확인한다. Spring 없이 돈다. */
class HighlightDetectorTests {

	/** PNG는 무손실이라 경계가 정확해야 한다. 글자 상자가 형광 가장자리를 덮지 않으므로 1px 안. */
	private static final int PNG_TOLERANCE = 1;
	/** JPEG는 색 경계가 번지므로 넓게 본다. */
	private static final int JPEG_TOLERANCE = 6;

	private final HighlightDetector detector = new HighlightDetector();

	@Test
	void 형광이_없는_페이지에서는_빈_목록() {
		byte[] png = SyntheticPage.builder(800, 600).png();

		assertThat(detector.detect(png)).isEmpty();
	}

	@Test
	void 형광_상자_1개의_좌표를_찾는다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600).highlight(2, 60, 480, SyntheticPage.YELLOW);

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(1);
		assertClose(found.get(0), page.highlightRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void 형광_상자_2개를_각각_찾는다_노랑과_분홍() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.highlight(1, 40, 520, SyntheticPage.YELLOW)
				.highlight(5, 200, 700, SyntheticPage.PINK);

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(2);
		List<PixelRect> expected = page.highlightRects();
		assertClose(found.get(0), expected.get(0), PNG_TOLERANCE);
		assertClose(found.get(1), expected.get(1), PNG_TOLERANCE);
	}

	@Test
	void 글자가_줄_전체를_덮어_위아래로_갈린_형광_띠는_mergeGap_안이면_하나로_합친다() {
		// 보통은 단어 사이 10px 틈으로 위아래 띠가 이어지지만, 틈이 없는 최악 조건(solidLines)에서는 7px 띠 둘로 갈린다(사이 18px).
		SyntheticPage.Builder page = SyntheticPage.builder(800, 400).solidLines().highlight(0, 60, 400, SyntheticPage.YELLOW);

		// 기본 mergeGap(8px)으로는 두 조각
		assertThat(detector.detect(page.png())).hasSize(2);

		// 글자 높이 이상의 mergeGap이면 하나
		HighlightDetector wideGap = new HighlightDetector(
				new HighlightDetector.Options(0.35, 0.45, 100, SyntheticPage.TEXT_HEIGHT + 2, 6));
		List<PixelRect> found = wideGap.detect(page.png());

		assertThat(found).hasSize(1);
		assertClose(found.get(0), page.highlightRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void 연한_갈색_종이색_배경은_형광으로_잡지_않는다() {
		byte[] paperOnly = SyntheticPage.builder(800, 600).background(SyntheticPage.PAPER).png();

		assertThat(detector.detect(paperOnly)).isEmpty();
	}

	@Test
	void 종이색_배경_위의_형광만_찾는다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.background(SyntheticPage.PAPER)
				.highlight(3, 100, 600, SyntheticPage.PINK);

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(1);
		assertClose(found.get(0), page.highlightRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void JPEG로_압축해도_영역을_찾는다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.background(SyntheticPage.PAPER)
				.highlight(1, 60, 500, SyntheticPage.YELLOW)
				.highlight(4, 60, 500, SyntheticPage.PINK);

		List<PixelRect> found = detector.detect(page.jpeg(0.75f));

		assertThat(found).hasSize(2);
		List<PixelRect> expected = page.highlightRects();
		assertClose(found.get(0), expected.get(0), JPEG_TOLERANCE);
		assertClose(found.get(1), expected.get(1), JPEG_TOLERANCE);
	}

	@Test
	void 글자가_없는_큰_이미지에서도_빈_목록_흰바탕() {
		byte[] png = SyntheticPage.builder(2000, 1500).withoutText().png();

		assertThat(detector.detect(png)).isEmpty();
	}

	@Test
	void 감지_중_임시_폴더에_ImageIO_캐시_파일을_만들지_않는다() throws IOException {
		Path tmp = Path.of(System.getProperty("java.io.tmpdir"));
		List<Path> before = imageioTempFiles(tmp);

		detector.detect(SyntheticPage.builder(800, 600).highlight(1, 60, 400, SyntheticPage.YELLOW).png());
		detector.detect(SyntheticPage.builder(800, 600).highlight(1, 60, 400, SyntheticPage.YELLOW).jpeg(0.8f));

		assertThat(imageioTempFiles(tmp)).containsExactlyInAnyOrderElementsOf(before);
	}

	@Test
	void 읽을_수_없는_바이트는_IllegalArgumentException() {
		assertThatThrownBy(() -> detector.detect(new byte[] {1, 2, 3, 4})).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> detector.detect(new byte[0])).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> detector.detect((byte[]) null)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void 옵션_범위_밖은_거부한다() {
		assertThatThrownBy(() -> new HighlightDetector.Options(1.5, 0.5, 100, 8, 6)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new HighlightDetector.Options(0.3, 0.5, 0, 8, 6)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new HighlightDetector.Options(0.3, 0.5, 100, -1, 6)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new HighlightDetector.Options(0.3, 0.5, 100, 8, 0)).isInstanceOf(IllegalArgumentException.class);
	}

	private static void assertClose(PixelRect actual, PixelRect expected, int tolerance) {
		assertThat(actual.x()).as("x").isCloseTo(expected.x(), within(tolerance));
		assertThat(actual.y()).as("y").isCloseTo(expected.y(), within(tolerance));
		assertThat(actual.right()).as("right").isCloseTo(expected.right(), within(tolerance));
		assertThat(actual.bottom()).as("bottom").isCloseTo(expected.bottom(), within(tolerance));
	}

	/** JDK ImageIO의 파일 캐시는 임시 폴더에 imageio*.tmp 이름으로 생긴다. */
	private static List<Path> imageioTempFiles(Path tmp) throws IOException {
		List<Path> files = new ArrayList<>();
		try (DirectoryStream<Path> stream = Files.newDirectoryStream(tmp, "imageio*.tmp")) {
			stream.forEach(files::add);
		}
		return files;
	}

}
