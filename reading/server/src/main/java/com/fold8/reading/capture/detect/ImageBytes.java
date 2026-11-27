package com.fold8.reading.capture.detect;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Iterator;

/**
 * 이미지 바이트(PNG·JPEG 등)를 메모리에서만 디코딩한다.
 *
 * <p>{@code ImageIO.read(InputStream)}는 기본 설정에서 임시 폴더에 캐시 파일을 만든다
 * ({@code ImageIO.getUseCache()} 기본값 true). 책 페이지 원본을 디스크에 남기지 않기로 했으므로
 * (설계 2절·D-I8) 전역 설정을 건드리지 않고 {@link MemoryCacheImageInputStream}을 직접 쓴다.
 */
final class ImageBytes {

	private ImageBytes() {
	}

	/**
	 * @throws IllegalArgumentException 지원하지 않는 형식이거나 깨진 바이트
	 */
	static BufferedImage decode(byte[] bytes) {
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
				return reader.read(0);
			}
			finally {
				reader.dispose();
			}
		}
		catch (IOException e) {
			throw new IllegalArgumentException("이미지를 디코딩할 수 없다", e);
		}
	}

}
