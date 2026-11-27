package com.fold8.reading.capture.detect;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;

/**
 * 이미지 바이트(PNG·JPEG 등)를 메모리에서만 디코딩·인코딩한다.
 *
 * <p>{@code ImageIO.read(InputStream)}·{@code ImageIO.write(...)}는 기본 설정에서 임시 폴더에 캐시 파일을 만든다
 * ({@code ImageIO.getUseCache()} 기본값 true). 책 페이지 원본을 디스크에 남기지 않기로 했으므로
 * (설계 2절·9절) 전역 설정을 건드리지 않고 {@link MemoryCacheImageInputStream}·{@link MemoryCacheImageOutputStream}을 직접 쓴다.
 */
public final class ImageBytes {

	private ImageBytes() {
	}

	/** 디코딩 결과와 입력 형식 이름(ImageIO 기준, 소문자. 예: {@code png}, {@code jpeg}). */
	public record Decoded(BufferedImage image, String format) {
	}

	/**
	 * @throws IllegalArgumentException 지원하지 않는 형식이거나 깨진 바이트
	 */
	public static BufferedImage decode(byte[] bytes) {
		return decode(bytes, Long.MAX_VALUE).image();
	}

	/**
	 * 픽셀 수(가로 × 세로) 상한을 헤더만 읽어 먼저 확인하고 디코딩한다. 작은 파일이 거대한 크기를 주장하는 "압축 폭탄"이
	 * 메모리를 다 쓰기 전에 거른다 (D-I8).
	 *
	 * @throws IllegalArgumentException 지원하지 않는 형식이거나 깨진 바이트
	 * @throws ImageTooLargeException    가로 × 세로가 {@code maxPixels}를 넘을 때
	 */
	public static Decoded decode(byte[] bytes, long maxPixels) {
		if (bytes == null || bytes.length == 0) {
			throw new IllegalArgumentException("이미지 바이트가 비어 있다");
		}
		try (MemoryCacheImageInputStream in = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
			Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
			if (!readers.hasNext()) {
				throw new IllegalArgumentException("읽을 수 없는 이미지 형식");
			}
			ImageReader reader = readers.next();
			try {
				reader.setInput(in, true, true);
				long width = reader.getWidth(0);
				long height = reader.getHeight(0);
				if (width <= 0 || height <= 0) {
					throw new IllegalArgumentException("이미지 크기가 0이다");
				}
				if (width * height > maxPixels) {
					throw new ImageTooLargeException(width + "x" + height + " 픽셀은 상한 " + maxPixels + "을 넘는다");
				}
				BufferedImage image = reader.read(0);
				if (image == null) {
					throw new IllegalArgumentException("이미지를 디코딩할 수 없다");
				}
				return new Decoded(image, reader.getFormatName().toLowerCase(Locale.ROOT));
			}
			finally {
				reader.dispose();
			}
		}
		catch (IOException e) {
			throw new IllegalArgumentException("이미지를 디코딩할 수 없다", e);
		}
	}

	/** 메모리에서 JPEG로 인코딩한다. 알파 채널이 없는 이미지({@code TYPE_INT_RGB} 등)만 받는다. */
	public static byte[] encodeJpeg(BufferedImage image, float quality) {
		ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
		ByteArrayOutputStream bytes = new ByteArrayOutputStream();
		try (MemoryCacheImageOutputStream out = new MemoryCacheImageOutputStream(bytes)) {
			writer.setOutput(out);
			ImageWriteParam param = writer.getDefaultWriteParam();
			param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
			param.setCompressionQuality(quality);
			writer.write(null, new IIOImage(image, null, null), param);
		}
		catch (IOException e) {
			throw new IllegalStateException("JPEG 인코딩 실패", e);
		}
		finally {
			writer.dispose();
		}
		return bytes.toByteArray();
	}

	/** 픽셀 수 상한 초과. 깨진 입력({@link IllegalArgumentException})과 구분해 413으로 답할 수 있게 따로 둔다. */
	public static final class ImageTooLargeException extends RuntimeException {

		public ImageTooLargeException(String message) {
			super(message);
		}

	}

}
