package com.fold8.reading.capture.detect;

import org.junit.jupiter.api.Test;

import java.awt.Color;
import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

/** 합성 이미지로 밑줄(가로선) 감지를 확인한다. Spring 없이 돈다. */
class UnderlineDetectorTests {

	/** PNG는 무손실이고 선을 안티에일리어싱 없이 그리므로 1px 안. */
	private static final int PNG_TOLERANCE = 1;
	/** JPEG는 선 가장자리가 번져 두께가 1~2px 늘어난다. */
	private static final int JPEG_TOLERANCE = 3;

	private final UnderlineDetector detector = new UnderlineDetector();

	// ---- 밑줄 없음: 글자 획이 가로선으로 잡히면 안 된다 ----

	@Test
	void 꽉_찬_글자_상자만_있는_페이지에서는_빈_목록() {
		byte[] png = SyntheticPage.builder(800, 600).png();

		assertThat(detector.detect(png)).isEmpty();
	}

	@Test
	void 획으로_그린_글자만_있는_페이지에서는_빈_목록_가로_획은_밑줄이_아니다() {
		// 글자 칸마다 가로 획 2개(11px)가 있고, 칸 사이 5px 틈으로 바닥 획이 점선처럼 늘어선다. 이것이 밑줄로 이어지면 오탐이다
		byte[] png = SyntheticPage.builder(800, 600).strokeText().png();

		assertThat(detector.detect(png)).isEmpty();
	}

	@Test
	void 줄_전체를_덮는_굵은_글자_띠는_밑줄이_아니다() {
		byte[] png = SyntheticPage.builder(800, 600).solidLines().png();

		assertThat(detector.detect(png)).isEmpty();
	}

	@Test
	void 글자가_없는_빈_페이지와_종이색_페이지에서는_빈_목록() {
		assertThat(detector.detect(SyntheticPage.builder(800, 600).withoutText().png())).isEmpty();
		assertThat(detector.detect(SyntheticPage.builder(800, 600).background(SyntheticPage.PAPER).png())).isEmpty();
	}

	@Test
	void 형광만_있는_페이지에서는_빈_목록() {
		byte[] png = SyntheticPage.builder(800, 600).highlight(2, 60, 480, SyntheticPage.YELLOW).png();

		assertThat(detector.detect(png)).isEmpty();
	}

	// ---- 밑줄 있음 ----

	@Test
	void 밑줄_1개의_좌표를_찾는다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600).underline(2, 60, 480);

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(1);
		assertClose(found.get(0), page.underlineRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void 밑줄_2개를_각각_찾는다_검정과_전자책_빨강() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.underline(1, 40, 520)
				.underline(new SyntheticPage.Underline(5, 200, 700, SyntheticPage.RED_INK, 2, 2, 0));

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(2);
		List<PixelRect> expected = page.underlineRects();
		assertClose(found.get(0), expected.get(0), PNG_TOLERANCE);
		assertClose(found.get(1), expected.get(1), PNG_TOLERANCE);
	}

	@Test
	void 획으로_그린_글자에_닿은_밑줄도_찾는다() {
		// gap 0: 밑줄 윗변이 글자 바닥에 붙는다. 세로 획(2px)이 밑줄을 가로지르는 자리는 두꺼워져 빠지지만 closeGap(3px)으로 이어진다
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.strokeText()
				.underline(new SyntheticPage.Underline(3, 60, 500, Color.BLACK, 0, SyntheticPage.UNDERLINE_THICKNESS, 0));

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(1);
		// 선 끝이 세로 획 자리와 겹치면 그 2px는 못 잇는다
		assertClose(found.get(0), page.underlineRects().get(0), SyntheticPage.STROKE);
	}

	@Test
	void 기울어진_손_밑줄은_하나의_사각형으로_찾는다() {
		// 400px 길이에서 6px 내려가는 선. 성분의 높이(8px)는 두께(3px)보다 크지만 픽셀별 세로 길이는 3px이므로 가는 선으로 본다
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.underline(new SyntheticPage.Underline(2, 60, 460, Color.BLACK, SyntheticPage.UNDERLINE_GAP,
						SyntheticPage.UNDERLINE_THICKNESS, 6));

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(1);
		assertClose(found.get(0), page.underlineRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void 종이색_배경_위의_밑줄도_찾는다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600).background(SyntheticPage.PAPER).underline(4, 100, 600);

		List<PixelRect> found = detector.detect(page.png());

		assertThat(found).hasSize(1);
		assertClose(found.get(0), page.underlineRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void 형광과_밑줄이_함께_있으면_각_감지기가_자기_것만_찾는다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.highlight(1, 60, 500, SyntheticPage.YELLOW)
				.underline(new SyntheticPage.Underline(3, 60, 500, SyntheticPage.RED_INK, 3, 3, 0));

		byte[] png = page.png();
		List<PixelRect> underlines = detector.detect(png);
		List<PixelRect> highlights = new HighlightDetector().detect(png);

		assertThat(underlines).hasSize(1);
		assertClose(underlines.get(0), page.underlineRects().get(0), PNG_TOLERANCE);
		// 빨간 밑줄은 채도가 높지만 3px로 가늘어 형광(minThickness 6px)으로 잡히지 않는다
		assertThat(highlights).hasSize(1);
		assertClose(highlights.get(0), page.highlightRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void JPEG로_압축해도_밑줄을_찾는다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.background(SyntheticPage.PAPER)
				.underline(1, 60, 500)
				.underline(4, 60, 500);

		List<PixelRect> found = detector.detect(page.jpeg(0.75f));

		assertThat(found).hasSize(2);
		List<PixelRect> expected = page.underlineRects();
		assertClose(found.get(0), expected.get(0), JPEG_TOLERANCE);
		assertClose(found.get(1), expected.get(1), JPEG_TOLERANCE);
	}

	// ---- 임계값 ----

	@Test
	void minLength보다_짧은_가로선은_버린다() {
		byte[] png = SyntheticPage.builder(800, 600).underline(2, 100, 130).png(); // 30px < 40px

		assertThat(detector.detect(png)).isEmpty();

		UnderlineDetector shortOk = new UnderlineDetector(new UnderlineDetector.Options(0.55, 8, 20, 3));
		assertThat(shortOk.detect(png)).hasSize(1);
	}

	@Test
	void maxThickness보다_두꺼운_띠는_밑줄이_아니다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.underline(new SyntheticPage.Underline(2, 60, 480, Color.BLACK, SyntheticPage.UNDERLINE_GAP, 12, 0)); // 12px 두께

		assertThat(detector.detect(page.png())).isEmpty();

		UnderlineDetector thickOk = new UnderlineDetector(new UnderlineDetector.Options(0.55, 12, 40, 3));
		List<PixelRect> found = thickOk.detect(page.png());
		assertThat(found).hasSize(1);
		assertClose(found.get(0), page.underlineRects().get(0), PNG_TOLERANCE);
	}

	@Test
	void closeGap이_0이면_글자_획에_닿은_밑줄이_조각난다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
				.strokeText()
				.underline(new SyntheticPage.Underline(3, 60, 500, Color.BLACK, 0, SyntheticPage.UNDERLINE_THICKNESS, 0));

		UnderlineDetector noClose = new UnderlineDetector(new UnderlineDetector.Options(0.55, 8, 40, 0));

		// 세로 획(18px 간격)이 선을 끊어 단어 사이 틈을 합쳐도 조각이 40px를 넘지 못한다 — 이어 붙이기가 필요한 이유
		assertThat(noClose.detect(page.png())).isEmpty();
		assertThat(detector.detect(page.png())).hasSize(1);
	}

	// ---- 입력·옵션 ----

	@Test
	void 감지_중_임시_폴더에_ImageIO_캐시_파일을_만들지_않는다() throws IOException {
		Path tmp = Path.of(System.getProperty("java.io.tmpdir"));
		List<Path> before = imageioTempFiles(tmp);

		detector.detect(SyntheticPage.builder(800, 600).underline(1, 60, 400).png());
		detector.detect(SyntheticPage.builder(800, 600).underline(1, 60, 400).jpeg(0.8f));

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
		assertThatThrownBy(() -> new UnderlineDetector.Options(1.5, 8, 40, 3)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new UnderlineDetector.Options(0.5, 0, 40, 3)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new UnderlineDetector.Options(0.5, 8, 0, 3)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new UnderlineDetector.Options(0.5, 8, 40, -1)).isInstanceOf(IllegalArgumentException.class);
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
