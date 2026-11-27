package com.fold8.reading.capture.detect;

import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 단어 상자와 표시 영역의 겹침 판정. 임계값 경계는 감지기 없이 사각형만으로, 종합·한계·디스크 검사는 합성 이미지로 본다. Spring 없이 돈다.
 */
class MarkedWordFinderTests {

	/** 폭 100, 높이 20, 넓이 2,000. 바닥 y=120, 밑줄 띠는 기본 비율 0.5로 y 120~130. */
	private static final WordBox WORD = new WordBox("단어", new PixelRect(100, 100, 100, 20));

	private final MarkedWordFinder finder = new MarkedWordFinder();

	// ---- 형광 임계값 경계 (기본 50%) ----

	@Test
	void 형광이_단어_넓이의_정확히_50퍼센트를_덮으면_표시된_단어다() {
		List<MarkedWord> found = finder.find(List.of(WORD), List.of(new PixelRect(100, 100, 50, 20)), List.of());

		assertThat(found).hasSize(1);
		assertThat(found.get(0).index()).isZero();
		assertThat(found.get(0).word()).isEqualTo(WORD);
		assertThat(found.get(0).marks()).containsExactly(MarkType.HIGHLIGHT);
	}

	@Test
	void 형광이_49퍼센트만_덮으면_표시되지_않는다() {
		assertThat(finder.find(List.of(WORD), List.of(new PixelRect(100, 100, 49, 20)), List.of())).isEmpty();
	}

	@Test
	void 형광_조각_여럿이_합쳐서_50퍼센트를_덮으면_표시된_단어다() {
		// 30% + 20%. 서로 겹치지 않는 조각
		List<PixelRect> pieces = List.of(new PixelRect(100, 100, 30, 20), new PixelRect(150, 100, 20, 20));

		assertThat(finder.find(List.of(WORD), pieces, List.of())).hasSize(1);
	}

	@Test
	void 단어_상자_밖의_형광은_세지_않는다() {
		// 단어 폭 전체를 덮는 듯하지만 세로로 절반만 걸친다(위쪽 10px은 상자 밖) → 50% 미만이 아니라 정확히 50%
		assertThat(finder.find(List.of(WORD), List.of(new PixelRect(0, 90, 400, 20)), List.of())).hasSize(1);
		// 9px만 걸치면 45%
		assertThat(finder.find(List.of(WORD), List.of(new PixelRect(0, 91, 400, 18)), List.of())).isEmpty();
	}

	@Test
	void 형광_임계값은_설정값이다() {
		MarkedWordFinder strict = new MarkedWordFinder(new MarkedWordFinder.Options(0.9, 0.6, 0.5));
		MarkedWordFinder loose = new MarkedWordFinder(new MarkedWordFinder.Options(0.1, 0.6, 0.5));
		List<PixelRect> half = List.of(new PixelRect(100, 100, 50, 20));

		assertThat(strict.find(List.of(WORD), half, List.of())).isEmpty();
		assertThat(loose.find(List.of(WORD), half, List.of())).hasSize(1);
	}

	// ---- 밑줄 임계값 경계 (폭 60%, 띠 0~50%) ----

	@Test
	void 밑줄이_단어_폭의_정확히_60퍼센트를_덮으면_표시된_단어다() {
		List<MarkedWord> found = finder.find(List.of(WORD), List.of(), List.of(new PixelRect(100, 123, 60, 3)));

		assertThat(found).hasSize(1);
		assertThat(found.get(0).marks()).containsExactly(MarkType.UNDERLINE);
	}

	@Test
	void 밑줄이_59퍼센트만_덮으면_표시되지_않는다() {
		assertThat(finder.find(List.of(WORD), List.of(), List.of(new PixelRect(100, 123, 59, 3)))).isEmpty();
	}

	@Test
	void 밑줄_세로_중심이_띠의_양_끝_경계에_있으면_포함_그_밖이면_제외() {
		// 띠는 y 120(바닥) ~ 130(바닥 + 20 × 0.5). 높이 2인 선의 중심은 y + 1
		assertThat(finder.find(List.of(WORD), List.of(), List.of(new PixelRect(100, 119, 100, 2)))).as("중심 120 = 바닥").hasSize(1);
		assertThat(finder.find(List.of(WORD), List.of(), List.of(new PixelRect(100, 118, 100, 2)))).as("중심 119, 글자 안").isEmpty();
		assertThat(finder.find(List.of(WORD), List.of(), List.of(new PixelRect(100, 129, 100, 2)))).as("중심 130 = 띠 아래 끝").hasSize(1);
		assertThat(finder.find(List.of(WORD), List.of(), List.of(new PixelRect(100, 130, 100, 2)))).as("중심 131, 띠 밖").isEmpty();
	}

	@Test
	void 글자에서_떨어진_가로선_페이지_구분선은_밑줄이_아니다() {
		// 바닥에서 15px 아래(글자 높이의 75%)에 있는 긴 선
		assertThat(finder.find(List.of(WORD), List.of(), List.of(new PixelRect(0, 135, 500, 2)))).isEmpty();

		// 띠를 글자 높이만큼(1.0) 넓히면 잡힌다
		MarkedWordFinder wideBand = new MarkedWordFinder(new MarkedWordFinder.Options(0.5, 0.6, 1.0));
		assertThat(wideBand.find(List.of(WORD), List.of(), List.of(new PixelRect(0, 135, 500, 2)))).hasSize(1);
	}

	@Test
	void 끊긴_밑줄_조각들의_x_구간을_합쳐서_덮은_폭을_센다() {
		// 35px + 35px, 사이 5px 끊김 → 70%
		List<PixelRect> fragments = List.of(new PixelRect(100, 123, 35, 3), new PixelRect(140, 123, 35, 3));

		assertThat(finder.find(List.of(WORD), List.of(), fragments)).hasSize(1);
	}

	@Test
	void 겹치는_밑줄_조각은_두_번_세지_않는다() {
		// 100~150과 120~150: 단순 합이면 80px이지만 실제 덮은 폭은 50px → 60% 미만
		List<PixelRect> overlapping = List.of(new PixelRect(100, 123, 50, 3), new PixelRect(120, 123, 30, 3));

		assertThat(finder.find(List.of(WORD), List.of(), overlapping)).isEmpty();
	}

	@Test
	void 밑줄_임계값은_설정값이다() {
		MarkedWordFinder strict = new MarkedWordFinder(new MarkedWordFinder.Options(0.5, 0.9, 0.5));
		List<PixelRect> sixty = List.of(new PixelRect(100, 123, 60, 3));

		assertThat(strict.find(List.of(WORD), List.of(), sixty)).isEmpty();
		assertThat(finder.find(List.of(WORD), List.of(), sixty)).hasSize(1);
	}

	// ---- 둘 다, 순서, 빈 입력 ----

	@Test
	void 형광과_밑줄이_모두_있는_단어는_두_표시를_함께_가진다() {
		List<MarkedWord> found = finder.find(List.of(WORD),
				List.of(new PixelRect(100, 100, 100, 20)), List.of(new PixelRect(100, 123, 100, 3)));

		assertThat(found).hasSize(1);
		assertThat(found.get(0).marks()).containsExactlyInAnyOrder(MarkType.HIGHLIGHT, MarkType.UNDERLINE);
		assertThat(found.get(0).has(MarkType.HIGHLIGHT)).isTrue();
		assertThat(found.get(0).has(MarkType.UNDERLINE)).isTrue();
	}

	@Test
	void 표시된_단어만_입력_순서와_원래_index로_돌려준다() {
		WordBox a = new WordBox("a", new PixelRect(0, 100, 50, 20));
		WordBox b = new WordBox("b", new PixelRect(60, 100, 50, 20));
		WordBox c = new WordBox("c", new PixelRect(120, 100, 50, 20));
		List<PixelRect> highlight = List.of(new PixelRect(120, 100, 50, 20)); // c만
		List<PixelRect> underline = List.of(new PixelRect(0, 123, 50, 3)); // a만

		List<MarkedWord> found = finder.find(List.of(a, b, c), highlight, underline);

		assertThat(found).extracting(MarkedWord::index).containsExactly(0, 2);
		assertThat(found).extracting(m -> m.word().text()).containsExactly("a", "c");
		assertThat(found.get(0).marks()).containsExactly(MarkType.UNDERLINE);
		assertThat(found.get(1).marks()).containsExactly(MarkType.HIGHLIGHT);
	}

	@Test
	void 단어가_없거나_표시가_없으면_빈_목록() {
		assertThat(finder.find(List.of(), List.of(new PixelRect(0, 0, 10, 10)), List.of(new PixelRect(0, 20, 10, 2)))).isEmpty();
		assertThat(finder.find(List.of(WORD), List.of(), List.of())).isEmpty();
	}

	@Test
	void 옵션_범위_밖은_거부한다() {
		assertThatThrownBy(() -> new MarkedWordFinder.Options(0, 0.6, 0.5)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new MarkedWordFinder.Options(1.1, 0.6, 0.5)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new MarkedWordFinder.Options(0.5, 0, 0.5)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new MarkedWordFinder.Options(0.5, 0.6, 0)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new MarkedWord(0, WORD, java.util.Set.of())).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new MarkedWord(-1, WORD, java.util.Set.of(MarkType.HIGHLIGHT))).isInstanceOf(IllegalArgumentException.class);
	}

	// ---- 합성 이미지 종합 ----

	@Test
	void 형광과_밑줄이_둘_다_있는_페이지에서_표시된_단어를_종류별로_고른다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600);
		List<WordBox> line1 = page.wordsOnLine(1);
		List<WordBox> line3 = page.wordsOnLine(3);
		// 1번 줄: 단어 1~4에 노란 형광, 단어 3~5에 검은 밑줄(3·4는 둘 다). 3번 줄: 단어 1~4에 빨간 밑줄.
		// 5번 줄 아래 10px(글자 높이의 56%)에 긴 가로선 = 페이지 구분선, 어느 단어에도 붙지 않아야 한다
		page.highlight(1, line1.get(1).rect().x(), line1.get(4).rect().right(), SyntheticPage.YELLOW)
				.underline(1, line1.get(3).rect().x(), line1.get(5).rect().right())
				.underline(new SyntheticPage.Underline(3, line3.get(1).rect().x(), line3.get(4).rect().right(),
						SyntheticPage.RED_INK, 3, 3, 0))
				.underline(new SyntheticPage.Underline(5, SyntheticPage.MARGIN, 800 - SyntheticPage.MARGIN, Color.BLACK, 10, 2, 0));

		List<MarkedWord> found = finder.find(page.png(), page.wordBoxes());

		assertThat(found).extracting(m -> m.word().text())
				.containsExactly("w1-1", "w1-2", "w1-3", "w1-4", "w1-5", "w3-1", "w3-2", "w3-3", "w3-4");
		assertThat(marksOf(found, "w1-1")).containsExactly(MarkType.HIGHLIGHT);
		assertThat(marksOf(found, "w1-2")).containsExactly(MarkType.HIGHLIGHT);
		assertThat(marksOf(found, "w1-3")).containsExactlyInAnyOrder(MarkType.HIGHLIGHT, MarkType.UNDERLINE);
		assertThat(marksOf(found, "w1-4")).containsExactlyInAnyOrder(MarkType.HIGHLIGHT, MarkType.UNDERLINE);
		assertThat(marksOf(found, "w1-5")).containsExactly(MarkType.UNDERLINE);
		for (int i = 1; i <= 4; i++) {
			assertThat(marksOf(found, "w3-" + i)).containsExactly(MarkType.UNDERLINE);
		}
		// index는 전체 단어 목록 기준
		List<WordBox> all = page.wordBoxes();
		for (MarkedWord m : found) {
			assertThat(all.get(m.index())).isEqualTo(m.word());
		}
	}

	@Test
	void JPEG_페이지에서도_같은_단어를_고른다() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600).background(SyntheticPage.PAPER);
		List<WordBox> line2 = page.wordsOnLine(2);
		page.highlight(2, line2.get(0).rect().x(), line2.get(2).rect().right(), SyntheticPage.PINK)
				.underline(4, page.wordsOnLine(4).get(1).rect().x(), page.wordsOnLine(4).get(3).rect().right());

		List<MarkedWord> found = finder.find(page.jpeg(0.75f), page.wordBoxes());

		assertThat(found).extracting(m -> m.word().text()).containsExactly("w2-0", "w2-1", "w2-2", "w4-1", "w4-2", "w4-3");
	}

	@Test
	void 표시가_없는_페이지에서는_빈_목록() {
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600).strokeText();

		assertThat(finder.find(page.png(), page.wordBoxes())).isEmpty();
	}

	// ---- 한계 (D-I7b 메모): 급경사 밑줄 ----

	@Test
	void 급경사_밑줄은_감지기에서_사라져_단어가_표시되지_않는다() {
		// 400px에 60px 내려가는 선(약 8.5°, 열 6.7개당 1px). UnderlineDetector의 행별 열기(minLength 40)에서
		// 한 행에 남는 잉크는 두께 3 × 6.7 ≈ 20px뿐이라 선 전체가 지워진다 → 겹침 단계에 아무것도 오지 않는다.
		// 같은 선이 완만하면(6px 내려감, 행마다 ≈200px) 단어 6개가 밑줄로 잡힌다. 두 경우를 함께 고정해 한계를 명시한다
		SyntheticPage.Builder steep = SyntheticPage.builder(800, 600)
				.underline(new SyntheticPage.Underline(2, 60, 460, Color.BLACK, SyntheticPage.UNDERLINE_GAP,
						SyntheticPage.UNDERLINE_THICKNESS, 60));
		SyntheticPage.Builder gentle = SyntheticPage.builder(800, 600)
				.underline(new SyntheticPage.Underline(2, 60, 460, Color.BLACK, SyntheticPage.UNDERLINE_GAP,
						SyntheticPage.UNDERLINE_THICKNESS, 6));

		assertThat(new UnderlineDetector().detect(steep.png())).as("감지기 단계에서 이미 빈 목록").isEmpty();
		assertThat(finder.find(steep.png(), steep.wordBoxes())).isEmpty();

		assertThat(finder.find(gentle.png(), gentle.wordBoxes())).extracting(m -> m.word().text())
				.containsExactly("w2-0", "w2-1", "w2-2", "w2-3", "w2-4", "w2-5");
	}

	// ---- 디스크 미접촉 (D-I7a 메모 강화) ----

	@Test
	void ImageIO_파일_캐시를_켜고_캐시_폴더를_없는_폴더로_바꿔도_감지가_정상이다_파일_캐시를_쓰면_디코딩이_실패한다() throws IOException {
		// 기존 테스트(imageio*.tmp 검사)와 "빈 폴더 검사"는 결함을 못 잡는다: JDK는 디코딩이 끝나면 캐시 파일을 지우므로 사후 검사는 항상 통과한다.
		// 여기서는 ImageIO 캐시를 강제로 켜고 캐시 폴더를 지정한 뒤 그 폴더를 지운다. 디코딩·감지 경로 어디서든 파일 캐시
		// (FileCacheImageInputStream → Files.createTempFile)를 쓰면 NoSuchFileException으로 디코딩이 실패하므로,
		// find가 정상 결과를 돌려주는 것 자체가 파일 캐시를 쓰지 않는다는 증명이다.
		// setCacheDirectory는 호출 시점에 폴더가 있어야 하고(IllegalArgumentException), JUnit @TempDir 정리와 섞이지 않게 폴더를 직접 만든다
		boolean useCacheBefore = ImageIO.getUseCache();
		File cacheDirBefore = ImageIO.getCacheDirectory();
		Path cacheDir = Files.createTempDirectory("imageio-cache-must-not-be-used");
		try {
			ImageIO.setUseCache(true);
			ImageIO.setCacheDirectory(cacheDir.toFile());
			Files.delete(cacheDir);
			assertThat(ImageIO.getUseCache()).isTrue();
			assertThat(Files.notExists(cacheDir)).isTrue();

			SyntheticPage.Builder page = SyntheticPage.builder(800, 600)
					.highlight(1, 60, 400, SyntheticPage.YELLOW)
					.underline(3, 60, 400);
			assertThat(finder.find(page.png(), page.wordBoxes())).isNotEmpty();
			assertThat(finder.find(page.jpeg(0.8f), page.wordBoxes())).isNotEmpty();
			assertThat(Files.notExists(cacheDir)).as("감지가 캐시 폴더를 되살리지 않는다").isTrue();
		}
		finally {
			ImageIO.setUseCache(useCacheBefore);
			ImageIO.setCacheDirectory(cacheDirBefore);
			Files.deleteIfExists(cacheDir);
		}
	}

	@Test
	void 읽을_수_없는_바이트는_IllegalArgumentException() {
		assertThatThrownBy(() -> finder.find(new byte[] {1, 2, 3, 4}, List.of(WORD))).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> finder.find(new byte[0], List.of(WORD))).isInstanceOf(IllegalArgumentException.class);
	}

	private static java.util.Set<MarkType> marksOf(List<MarkedWord> found, String text) {
		return found.stream().filter(m -> m.word().text().equals(text)).findFirst()
				.orElseThrow(() -> new AssertionError(text + "가 표시된 단어에 없다"))
				.marks();
	}

}
