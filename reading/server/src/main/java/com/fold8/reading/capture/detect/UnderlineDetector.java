package com.fold8.reading.capture.detect;

import com.fold8.reading.capture.detect.ConnectedComponents.Component;

import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * 밑줄 감지 (설계 6.2절). 어두운 픽셀 가운데 "가늘고 긴 가로선"의 사각형을 돌려준다.
 *
 * <p>순서: ① 잉크 마스크(밝기가 {@code maxLuminance} 이하인 픽셀 — 검은 글자, 펜·연필 선, 전자책의 색 밑줄)
 * → ② 세로로 이어진 잉크 길이가 {@code maxThickness} 이하인 "가는" 픽셀만 남김(글자 몸통·세로 획이 빠진다)
 * → ③ 가로 닫기: 한 행에서 {@code closeGap} 이하 끊김을 메움(밑줄이 글자 꼬리와 닿아 끊긴 자리)
 * → ④ 가로 열기: 한 행에서 {@code minLength}보다 짧은 잉크 줄을 지움(글자의 가로 획, 하이픈)
 * → ⑤ 4방향 연결 성분의 사각형.
 *
 * <p>②를 성분 높이가 아니라 픽셀별 세로 길이로 보는 이유: 손으로 그린 밑줄은 조금 기울어 성분의 높이가 선 두께보다 커진다.
 * 긴 가로선이면 무엇이든(페이지 구분선, 표 테두리) 잡힌다. "어느 단어의 밑줄인지"는 단어 상자와 겹쳐 보는 {@link MarkedWordFinder}(D-I7c)가 정한다.
 *
 * <p><b>급경사 한계</b>: ④가 행(row) 단위라서, 선이 기울면 한 행에 남는 잉크 길이는 약 {@code 두께 × 길이 ÷ 내려간 픽셀}이다.
 * 이 값이 {@code minLength}보다 작아지는 기울기 — 기본값(두께 3px, 40px)이면 약 열 13개당 1px(≈4.3°) — 부터는 선 전체가 ④에서 지워져
 * 아무것도 찾지 못한다(끊긴 조각이 아니라 빈 목록). 열당 1px를 넘는 경사(≈45°)는 그 전에 ⑤의 4방향 연결도 끊긴다.
 * 테스트 {@code MarkedWordFinderTests.급경사_밑줄은_감지기에서_사라져_단어가_표시되지_않는다}로 고정. 기울기 보정은 전처리 몫(D-I8 이후).
 *
 * <p>OpenCV 바인딩 없이 JDK {@code java.awt.image}만 쓴다. 좌표는 입력 이미지의 픽셀 좌표 그대로다(축소·회전은 호출하는 쪽, D-I8).
 */
public final class UnderlineDetector {

	/**
	 * @param maxLuminance 잉크로 보는 밝기 상한(0~1, sRGB Rec.709 가중 평균). 검정(0)·빨강 #E53935(≈0.37)·파랑 #1E88E5(≈0.47)는 잉크,
	 *                     흰 종이(1.0)·wheat 종이(≈0.87)·노란 하이라이트 #FFEB3B(≈0.89)·연분홍 #FF80AB(≈0.62)는 아님
	 * @param maxThickness 선 두께 상한(픽셀). 세로로 이어진 잉크가 이보다 길면 글자 몸통으로 본다. 장축 2,000px 기준 펜 선 2~6px 가정
	 * @param minLength    선 길이 하한(픽셀). 이보다 짧은 가로 잉크 줄은 글자 획으로 보고 버린다. 글자 한 자 폭(≈글자 높이)보다 커야 한다
	 * @param closeGap     같은 행에서 이 길이 이하의 끊김은 메운다. 글자 꼬리(세로 획)가 밑줄을 가로지르는 자리를 잇기 위한 값.
	 *                     글자 획 사이 간격보다 작아야 획들이 한 줄로 이어지지 않는다
	 */
	public record Options(double maxLuminance, int maxThickness, int minLength, int closeGap) {

		public static final Options DEFAULT = new Options(0.55, 8, 40, 3);

		public Options {
			if (maxLuminance < 0 || maxLuminance > 1) {
				throw new IllegalArgumentException("maxLuminance는 0~1");
			}
			if (maxThickness < 1 || minLength < 1 || closeGap < 0) {
				throw new IllegalArgumentException("maxThickness·minLength는 1 이상, closeGap은 0 이상");
			}
		}
	}

	private final Options options;

	public UnderlineDetector() {
		this(Options.DEFAULT);
	}

	public UnderlineDetector(Options options) {
		this.options = options;
	}

	/**
	 * @param imageBytes PNG·JPEG 등 이미지 바이트. 디스크에 쓰지 않는다
	 * @return 가로선 사각형. 위에서 아래, 왼쪽에서 오른쪽 순. 없으면 빈 목록
	 * @throws IllegalArgumentException 이미지를 읽을 수 없을 때
	 */
	public List<PixelRect> detect(byte[] imageBytes) {
		return detect(ImageBytes.decode(imageBytes));
	}

	public List<PixelRect> detect(BufferedImage image) {
		int w = image.getWidth();
		int h = image.getHeight();
		int[] rgb = image.getRGB(0, 0, w, h, null, 0, w);
		boolean[] ink = inkMask(rgb);
		boolean[] thin = thinMask(ink, w, h);
		closeHorizontally(thin, w, h);
		openHorizontally(thin, w, h);
		List<PixelRect> result = new ArrayList<>();
		for (Component c : ConnectedComponents.find(thin, w, h, 1)) {
			result.add(c.rect());
		}
		result.sort(Comparator.comparingInt(PixelRect::y).thenComparingInt(PixelRect::x));
		return result;
	}

	/** 밝기(0~1)가 maxLuminance 이하인 픽셀만 true. */
	private boolean[] inkMask(int[] rgb) {
		boolean[] mask = new boolean[rgb.length];
		double limit = options.maxLuminance() * 255.0;
		for (int i = 0; i < rgb.length; i++) {
			int p = rgb[i];
			int r = (p >> 16) & 0xFF;
			int g = (p >> 8) & 0xFF;
			int b = p & 0xFF;
			double luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
			mask[i] = luminance <= limit;
		}
		return mask;
	}

	/** 열마다 세로로 이어진 잉크 길이를 재서 maxThickness 이하인 조각의 픽셀만 남긴다. */
	private boolean[] thinMask(boolean[] ink, int w, int h) {
		boolean[] thin = new boolean[ink.length];
		for (int x = 0; x < w; x++) {
			int y = 0;
			while (y < h) {
				if (!ink[y * w + x]) {
					y++;
					continue;
				}
				int start = y;
				while (y < h && ink[y * w + x]) {
					y++;
				}
				if (y - start <= options.maxThickness()) {
					for (int yy = start; yy < y; yy++) {
						thin[yy * w + x] = true;
					}
				}
			}
		}
		return thin;
	}

	/** 행마다 잉크 줄 사이 틈이 closeGap 이하면 메운다(제자리). */
	private void closeHorizontally(boolean[] mask, int w, int h) {
		if (options.closeGap() == 0) {
			return;
		}
		for (int y = 0; y < h; y++) {
			int row = y * w;
			int lastInkEnd = -1; // 직전 잉크 줄의 끝(배타)
			for (int x = 0; x < w; x++) {
				if (!mask[row + x]) {
					continue;
				}
				if (lastInkEnd >= 0 && x - lastInkEnd <= options.closeGap()) {
					for (int xx = lastInkEnd; xx < x; xx++) {
						mask[row + xx] = true;
					}
				}
				while (x < w && mask[row + x]) {
					x++;
				}
				lastInkEnd = x;
			}
		}
	}

	/** 행마다 길이가 minLength보다 짧은 잉크 줄을 지운다(제자리). */
	private void openHorizontally(boolean[] mask, int w, int h) {
		for (int y = 0; y < h; y++) {
			int row = y * w;
			int x = 0;
			while (x < w) {
				if (!mask[row + x]) {
					x++;
					continue;
				}
				int start = x;
				while (x < w && mask[row + x]) {
					x++;
				}
				if (x - start < options.minLength()) {
					for (int xx = start; xx < x; xx++) {
						mask[row + xx] = false;
					}
				}
			}
		}
	}

}
