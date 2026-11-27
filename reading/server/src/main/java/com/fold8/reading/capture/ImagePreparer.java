package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.ImageBytes;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;

/**
 * 전처리 (backend-design.md 6.1절 "장축 2,000px로 축소"). 업로드 바이트를 메모리에서 디코딩하고, 장축이 {@code maxLongSide}를
 * 넘으면 비율을 지켜 줄인다. 감지기(D-I7a·b)와 OCR은 **반드시 이 결과만** 받는다 — 큰 사진이 그대로 들어가면 픽셀 배열이 수억 바이트가 되고
 * 연결 성분 계산 시간도 그만큼 늘기 때문(D-I7a 메모).
 *
 * <p>줄이지 않아도 되는 이미지는 원본 바이트를 그대로 OCR에 넘긴다(재인코딩 손실 없음). 줄인 이미지는 JPEG 품질 0.9로 다시 인코딩한다.
 * 회전(EXIF) 보정은 아직 하지 않는다 — 폰 카메라가 EXIF 회전을 쓰면 OCR 결과와 감지 좌표는 같은 이미지 기준이라 서로 맞지만,
 * 사용자가 보는 방향과 다를 수 있다(8절 실물 시험에서 확인).
 */
public final class ImagePreparer {

	private static final float JPEG_QUALITY = 0.9f;

	/**
	 * @param image          감지기에 넣을 이미지 (장축 ≤ maxLongSide)
	 * @param bytes          OCR에 보낼 바이트. 줄였으면 JPEG, 아니면 원본 그대로
	 * @param mediaType      {@code bytes}의 미디어 타입
	 * @param originalWidth  원본 크기
	 * @param originalHeight 원본 크기
	 */
	public record Prepared(BufferedImage image, byte[] bytes, String mediaType, int originalWidth, int originalHeight) {

		public int width() {
			return image.getWidth();
		}

		public int height() {
			return image.getHeight();
		}

		public boolean scaled() {
			return width() != originalWidth || height() != originalHeight;
		}

	}

	private final int maxLongSide;
	private final long maxPixels;

	public ImagePreparer(int maxLongSide, long maxPixels) {
		if (maxLongSide < 1 || maxPixels < 1) {
			throw new IllegalArgumentException("maxLongSide·maxPixels는 1 이상");
		}
		this.maxLongSide = maxLongSide;
		this.maxPixels = maxPixels;
	}

	/**
	 * @throws IllegalArgumentException              읽을 수 없는 이미지
	 * @throws ImageBytes.ImageTooLargeException     픽셀 수가 상한을 넘는 이미지
	 */
	public Prepared prepare(byte[] original) {
		ImageBytes.Decoded decoded = ImageBytes.decode(original, maxPixels);
		BufferedImage source = decoded.image();
		int w = source.getWidth();
		int h = source.getHeight();
		int longSide = Math.max(w, h);
		if (longSide <= maxLongSide) {
			return new Prepared(source, original, "image/" + decoded.format(), w, h);
		}
		double ratio = maxLongSide / (double) longSide;
		int tw = Math.max(1, (int) Math.round(w * ratio));
		int th = Math.max(1, (int) Math.round(h * ratio));
		BufferedImage target = new BufferedImage(tw, th, BufferedImage.TYPE_INT_RGB);
		Graphics2D g = target.createGraphics();
		try {
			// 알파가 있는 PNG는 흰 바탕에 얹는다 (JPEG는 알파를 못 담고, 감지기는 종이 = 밝은 바탕을 전제한다)
			g.setColor(Color.WHITE);
			g.fillRect(0, 0, tw, th);
			g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
			g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
			g.drawImage(source, 0, 0, tw, th, null);
		}
		finally {
			g.dispose();
		}
		return new Prepared(target, ImageBytes.encodeJpeg(target, JPEG_QUALITY), "image/jpeg", w, h);
	}

}
