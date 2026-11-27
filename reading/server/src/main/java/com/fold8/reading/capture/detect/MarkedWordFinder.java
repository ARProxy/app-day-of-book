package com.fold8.reading.capture.detect;

import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;

/**
 * 단어 상자와 표시 영역(형광·밑줄)을 겹쳐 "표시된 단어"를 고른다 (설계 6.1절 "겹침 판정", 6.2절 표).
 *
 * <ul>
 * <li><b>형광</b>: 형광 사각형들이 단어 상자 넓이의 {@code minHighlightCoverage} 이상을 덮으면 {@link MarkType#HIGHLIGHT}.
 * 여러 형광 조각이 한 단어를 덮으면 넓이를 더한다(조각끼리 겹치는 경우는 {@link HighlightDetector}가 이미 합쳐 두므로 드물고, 1.0에서 자른다).</li>
 * <li><b>밑줄</b>: 가로선 사각형의 세로 중심이 단어 상자 바로 아래 띠 — 상자 바닥에서 글자 높이의 {@code underlineBandRatio}배까지 — 에 있고,
 * 그런 가로선들의 x 구간을 합친 길이가 단어 폭의 {@code minUnderlineCoverage} 이상이면 {@link MarkType#UNDERLINE}.
 * x 구간을 합쳐서 보는 이유: 글자 꼬리에 끊긴 밑줄이 조각 여럿으로 올 수 있다. 띠 아래쪽 경계를 두는 이유: 다음 줄의 밑줄·페이지 구분선을 빼기 위해.</li>
 * </ul>
 *
 * <p>비교는 모두 "이상"(≥)이다. 기본값(50%, 60%, 0.5)은 설계 6.2절의 가설이며 실물 시험(8절)에서 조정한다.
 * 좌표는 단어 상자와 표시 영역이 같은 이미지(같은 축소 비율) 기준이라고 가정한다 — 맞추는 일은 호출하는 쪽(D-I8).
 *
 * <p>한계(밑줄, D-I7b 메모): {@link UnderlineDetector}는 행별로 {@code minLength} 미만의 잉크 줄을 지우므로, 기울기가
 * {@code 두께 / minLength}(기본 3px 선이면 약 열 13개당 1px)보다 급한 손 밑줄은 행마다 짧은 조각이 되어 통째로 사라진다.
 * 그런 밑줄은 이 클래스에 도달하지 않아 단어가 표시되지 않는다(테스트 {@code MarkedWordFinderTests}로 고정). 기울기 보정은 전처리(D-I8 이후) 몫.
 */
public final class MarkedWordFinder {

	/**
	 * @param minHighlightCoverage 형광이 덮어야 하는 단어 상자 넓이의 비율(0 초과 ~ 1). 설계 6.2절 "겹침 50%"
	 * @param minUnderlineCoverage 밑줄이 덮어야 하는 단어 폭의 비율(0 초과 ~ 1). 설계 6.2절 "폭 60% 이상"
	 * @param underlineBandRatio   단어 상자 바닥 아래로 밑줄을 찾는 띠의 높이, 글자 높이에 대한 비율(0 초과). 설계 6.2절 "글자 높이의 0~50%"
	 */
	public record Options(double minHighlightCoverage, double minUnderlineCoverage, double underlineBandRatio) {

		public static final Options DEFAULT = new Options(0.5, 0.6, 0.5);

		public Options {
			if (minHighlightCoverage <= 0 || minHighlightCoverage > 1 || minUnderlineCoverage <= 0 || minUnderlineCoverage > 1) {
				throw new IllegalArgumentException("minHighlightCoverage·minUnderlineCoverage는 0 초과 1 이하");
			}
			if (underlineBandRatio <= 0) {
				throw new IllegalArgumentException("underlineBandRatio는 0 초과");
			}
		}
	}

	private final HighlightDetector highlightDetector;
	private final UnderlineDetector underlineDetector;
	private final Options options;

	public MarkedWordFinder() {
		this(new HighlightDetector(), new UnderlineDetector(), Options.DEFAULT);
	}

	public MarkedWordFinder(Options options) {
		this(new HighlightDetector(), new UnderlineDetector(), options);
	}

	public MarkedWordFinder(HighlightDetector highlightDetector, UnderlineDetector underlineDetector, Options options) {
		this.highlightDetector = highlightDetector;
		this.underlineDetector = underlineDetector;
		this.options = options;
	}

	/**
	 * 이미지를 한 번 디코딩해 두 감지기를 돌리고 단어 상자와 겹친다. 디스크에 쓰지 않는다.
	 *
	 * @param imageBytes PNG·JPEG 등 이미지 바이트
	 * @param words      OCR 단어 상자, 읽는 순서. 이미지와 같은 좌표계
	 * @throws IllegalArgumentException 이미지를 읽을 수 없을 때
	 */
	public List<MarkedWord> find(byte[] imageBytes, List<WordBox> words) {
		BufferedImage image = ImageBytes.decode(imageBytes);
		return find(words, highlightDetector.detect(image), underlineDetector.detect(image));
	}

	/**
	 * @param words      OCR 단어 상자, 읽는 순서
	 * @param highlights {@link HighlightDetector}가 찾은 형광 사각형
	 * @param underlines {@link UnderlineDetector}가 찾은 가로선 사각형
	 * @return 표시가 하나라도 있는 단어만, 입력 순서대로
	 */
	public List<MarkedWord> find(List<WordBox> words, List<PixelRect> highlights, List<PixelRect> underlines) {
		List<MarkedWord> result = new ArrayList<>();
		for (int i = 0; i < words.size(); i++) {
			WordBox word = words.get(i);
			EnumSet<MarkType> marks = EnumSet.noneOf(MarkType.class);
			if (highlightCoverage(word.rect(), highlights) >= options.minHighlightCoverage()) {
				marks.add(MarkType.HIGHLIGHT);
			}
			if (underlineCoverage(word.rect(), underlines) >= options.minUnderlineCoverage()) {
				marks.add(MarkType.UNDERLINE);
			}
			if (!marks.isEmpty()) {
				result.add(new MarkedWord(i, word, marks));
			}
		}
		return result;
	}

	/** 형광 사각형들과 겹치는 넓이의 합 ÷ 단어 상자 넓이. 1.0에서 자른다. */
	static double highlightCoverage(PixelRect word, List<PixelRect> highlights) {
		long covered = 0;
		for (PixelRect h : highlights) {
			covered += word.intersectionArea(h);
		}
		return Math.min(1.0, covered / (double) word.area());
	}

	/** 단어 아래 띠에 있는 가로선들의 x 구간을 단어 폭 안에서 합친 길이 ÷ 단어 폭. */
	double underlineCoverage(PixelRect word, List<PixelRect> underlines) {
		double bandTop = word.bottom();
		double bandBottom = word.bottom() + word.height() * options.underlineBandRatio();
		List<int[]> spans = new ArrayList<>();
		for (PixelRect u : underlines) {
			double centerY = u.y() + u.height() / 2.0;
			if (centerY < bandTop || centerY > bandBottom) {
				continue;
			}
			int left = Math.max(word.x(), u.x());
			int right = Math.min(word.right(), u.right());
			if (right > left) {
				spans.add(new int[] {left, right});
			}
		}
		return mergedLength(spans) / (double) word.width();
	}

	/** 구간 [left, right)들을 겹치는 것끼리 합친 총 길이. */
	private static long mergedLength(List<int[]> spans) {
		if (spans.isEmpty()) {
			return 0;
		}
		spans.sort(Comparator.comparingInt(s -> s[0]));
		long total = 0;
		int start = spans.get(0)[0];
		int end = spans.get(0)[1];
		for (int i = 1; i < spans.size(); i++) {
			int[] s = spans.get(i);
			if (s[0] <= end) {
				end = Math.max(end, s[1]);
			}
			else {
				total += end - start;
				start = s[0];
				end = s[1];
			}
		}
		return total + (end - start);
	}

}
