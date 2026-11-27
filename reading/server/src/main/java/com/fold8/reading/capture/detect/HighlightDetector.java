package com.fold8.reading.capture.detect;

import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * 형광펜·하이라이트 영역 감지 (설계 6.2절). 채도가 높은 픽셀을 모아 연결된 덩어리의 사각형을 돌려준다.
 *
 * <p>종이 바탕(채도 낮음)과 검은 글자(명도 낮음)는 빠지고, 글자 때문에 끊긴 형광 조각은 {@code mergeGap} 안이면 하나로 합친다.
 * OpenCV 바인딩 없이 JDK {@code java.awt.image}만 쓴다. 이유와 대안은 설계 6.2·6.4절.
 *
 * <p>좌표는 입력 이미지의 픽셀 좌표 그대로다(축소하지 않는다). 전처리(회전·축소)는 호출하는 쪽(D-I8) 몫.
 */
public final class HighlightDetector {

	/**
	 * @param minSaturation HSV 채도 하한(0~1). 이 값 이상이면 "색이 있다"고 본다. 연한 갈색 종이(wheat #F5DEB3, S≈0.27)는 빠지고
	 *                      전자책 노란 하이라이트(#FFEB3B, S≈0.77)·연분홍(#FF80AB, S≈0.50)은 잡히는 값. 실제 사진으로 다시 정한다(설계 8절)
	 * @param minValue      HSV 명도 하한(0~1). 어두운 픽셀(글자, 그림자)을 뺀다
	 * @param minArea       덩어리 픽셀 수 하한. JPEG 잡티·작은 색 아이콘을 버린다
	 * @param mergeGap      덩어리 사이 간격(픽셀)이 이 값 이하면 한 영역으로 합친다. 글자가 형광 띠를 위아래로 가를 때를 위한 값
	 * @param minThickness  합친 뒤 폭·높이 중 작은 쪽의 하한(픽셀). JPEG가 글자 테두리에 만드는 1~2px 색 띠(링잉)를 버린다.
	 *                      형광은 글자 높이만큼은 두껍다는 전제
	 */
	public record Options(double minSaturation, double minValue, int minArea, int mergeGap, int minThickness) {

		public static final Options DEFAULT = new Options(0.35, 0.45, 100, 8, 6);

		public Options {
			if (minSaturation < 0 || minSaturation > 1 || minValue < 0 || minValue > 1) {
				throw new IllegalArgumentException("minSaturation·minValue는 0~1");
			}
			if (minArea < 1 || mergeGap < 0 || minThickness < 1) {
				throw new IllegalArgumentException("minArea·minThickness는 1 이상, mergeGap은 0 이상");
			}
		}
	}

	private final Options options;

	public HighlightDetector() {
		this(Options.DEFAULT);
	}

	public HighlightDetector(Options options) {
		this.options = options;
	}

	/**
	 * @param imageBytes PNG·JPEG 등 이미지 바이트. 디스크에 쓰지 않는다
	 * @return 형광 영역 사각형. 위에서 아래, 왼쪽에서 오른쪽 순. 없으면 빈 목록
	 * @throws IllegalArgumentException 이미지를 읽을 수 없을 때
	 */
	public List<PixelRect> detect(byte[] imageBytes) {
		return detect(ImageBytes.decode(imageBytes));
	}

	public List<PixelRect> detect(BufferedImage image) {
		int w = image.getWidth();
		int h = image.getHeight();
		int[] rgb = image.getRGB(0, 0, w, h, null, 0, w);
		boolean[] mask = saturatedMask(rgb);
		List<Component> components = connectedComponents(mask, w, h);
		List<Component> merged = mergeNearby(components);
		List<PixelRect> result = new ArrayList<>();
		for (Component c : merged) {
			if (c.pixels >= options.minArea() && Math.min(c.rect.width(), c.rect.height()) >= options.minThickness()) {
				result.add(c.rect);
			}
		}
		result.sort(Comparator.comparingInt(PixelRect::y).thenComparingInt(PixelRect::x));
		return result;
	}

	/** 픽셀마다 HSV의 S·V를 구해 "채도 높고 밝은" 픽셀만 true. */
	private boolean[] saturatedMask(int[] rgb) {
		boolean[] mask = new boolean[rgb.length];
		for (int i = 0; i < rgb.length; i++) {
			int p = rgb[i];
			int r = (p >> 16) & 0xFF;
			int g = (p >> 8) & 0xFF;
			int b = p & 0xFF;
			int max = Math.max(r, Math.max(g, b));
			if (max == 0) {
				continue;
			}
			int min = Math.min(r, Math.min(g, b));
			double value = max / 255.0;
			double saturation = (max - min) / (double) max;
			mask[i] = value >= options.minValue() && saturation >= options.minSaturation();
		}
		return mask;
	}

	/** 4방향 연결 성분. 큐를 int 배열로 돌려 재귀 없이 처리한다. */
	private static List<Component> connectedComponents(boolean[] mask, int w, int h) {
		List<Component> components = new ArrayList<>();
		boolean[] seen = new boolean[mask.length];
		int[] queue = new int[mask.length];
		for (int start = 0; start < mask.length; start++) {
			if (!mask[start] || seen[start]) {
				continue;
			}
			int head = 0;
			int tail = 0;
			queue[tail++] = start;
			seen[start] = true;
			int left = Integer.MAX_VALUE;
			int top = Integer.MAX_VALUE;
			int right = -1;
			int bottom = -1;
			int pixels = 0;
			while (head < tail) {
				int idx = queue[head++];
				int x = idx % w;
				int y = idx / w;
				pixels++;
				left = Math.min(left, x);
				right = Math.max(right, x);
				top = Math.min(top, y);
				bottom = Math.max(bottom, y);
				if (x > 0) {
					tail = visit(mask, seen, queue, tail, idx - 1);
				}
				if (x < w - 1) {
					tail = visit(mask, seen, queue, tail, idx + 1);
				}
				if (y > 0) {
					tail = visit(mask, seen, queue, tail, idx - w);
				}
				if (y < h - 1) {
					tail = visit(mask, seen, queue, tail, idx + w);
				}
			}
			// 한두 픽셀짜리 잡티는 합치기 전에 버린다 (합치기가 O(n²)라 후보 수를 줄인다)
			if (pixels >= 8) {
				components.add(new Component(PixelRect.ofBounds(left, top, right, bottom), pixels));
			}
		}
		return components;
	}

	private static int visit(boolean[] mask, boolean[] seen, int[] queue, int tail, int idx) {
		if (mask[idx] && !seen[idx]) {
			seen[idx] = true;
			queue[tail++] = idx;
		}
		return tail;
	}

	/** 사각형을 mergeGap만큼 넓혀 맞닿는 것들을 더 합칠 게 없을 때까지 합친다. */
	private List<Component> mergeNearby(List<Component> components) {
		List<Component> result = new ArrayList<>(components);
		boolean mergedAny = true;
		while (mergedAny) {
			mergedAny = false;
			outer:
			for (int i = 0; i < result.size(); i++) {
				PixelRect grown = result.get(i).rect.expand(options.mergeGap());
				for (int j = i + 1; j < result.size(); j++) {
					if (grown.intersects(result.get(j).rect)) {
						Component a = result.get(i);
						Component b = result.remove(j);
						result.set(i, new Component(a.rect.union(b.rect), a.pixels + b.pixels));
						mergedAny = true;
						break outer;
					}
				}
			}
		}
		return result;
	}

	private record Component(PixelRect rect, int pixels) {
	}

}
