package com.fold8.reading.capture.detect;

/**
 * 이미지 픽셀 좌표의 사각형. 왼쪽 위 (x, y)와 크기. 오른쪽·아래 경계는 포함하지 않는다(right = x + width).
 * 표시 감지(형광·밑줄)와 OCR 단어 상자 겹침 판정(D-I7c)이 함께 쓴다.
 */
public record PixelRect(int x, int y, int width, int height) {

	public PixelRect {
		if (width <= 0 || height <= 0) {
			throw new IllegalArgumentException("width·height는 1 이상이어야 한다: " + width + "x" + height);
		}
	}

	/** 양 끝점(포함)으로 만든다. */
	static PixelRect ofBounds(int left, int top, int rightInclusive, int bottomInclusive) {
		return new PixelRect(left, top, rightInclusive - left + 1, bottomInclusive - top + 1);
	}

	public int right() {
		return x + width;
	}

	public int bottom() {
		return y + height;
	}

	public long area() {
		return (long) width * height;
	}

	/** 네 변을 gap 픽셀씩 넓힌 사각형. 음수 좌표도 허용한다(비교용). */
	public PixelRect expand(int gap) {
		return new PixelRect(x - gap, y - gap, width + 2 * gap, height + 2 * gap);
	}

	public boolean intersects(PixelRect other) {
		return x < other.right() && other.x < right() && y < other.bottom() && other.y < bottom();
	}

	/** 둘을 모두 덮는 가장 작은 사각형. */
	public PixelRect union(PixelRect other) {
		int left = Math.min(x, other.x);
		int top = Math.min(y, other.y);
		int right = Math.max(right(), other.right());
		int bottom = Math.max(bottom(), other.bottom());
		return new PixelRect(left, top, right - left, bottom - top);
	}

	/** 겹치는 부분의 넓이. 겹치지 않으면 0. */
	public long intersectionArea(PixelRect other) {
		int left = Math.max(x, other.x);
		int top = Math.max(y, other.y);
		int right = Math.min(right(), other.right());
		int bottom = Math.min(bottom(), other.bottom());
		if (right <= left || bottom <= top) {
			return 0;
		}
		return (long) (right - left) * (bottom - top);
	}

}
