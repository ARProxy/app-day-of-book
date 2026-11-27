package com.fold8.reading.capture.detect;

import java.util.ArrayList;
import java.util.List;

/**
 * 이진 마스크의 4방향 연결 성분. 형광 감지({@link HighlightDetector})와 밑줄 감지({@link UnderlineDetector})가 함께 쓴다.
 * 큐를 int 배열로 돌려 재귀 없이 처리한다.
 */
final class ConnectedComponents {

	/** 연결 성분 하나: 둘러싸는 사각형과 픽셀 수. */
	record Component(PixelRect rect, int pixels) {
	}

	private ConnectedComponents() {
	}

	/**
	 * @param mask      w*h 크기, 행 우선(row-major) 이진 마스크
	 * @param minPixels 이보다 픽셀 수가 적은 성분은 버린다(잡티). 1이면 모두 돌려준다
	 * @return 발견 순서(위에서 아래로 훑은 순)의 성분 목록
	 */
	static List<Component> find(boolean[] mask, int w, int h, int minPixels) {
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
			if (pixels >= minPixels) {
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

}
