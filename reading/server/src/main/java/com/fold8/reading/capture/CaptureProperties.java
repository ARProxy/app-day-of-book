package com.fold8.reading.capture;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;

/**
 * {@code app.capture.*} 글귀 사진 처리 설정 (backend-design.md 6.1·6.4절).
 * <ul>
 * <li>{@code max-image-bytes}: 업로드 1장 상한. 기본 10MB (6.4절 가설). 서블릿 {@code spring.servlet.multipart.max-file-size}와 맞춘다</li>
 * <li>{@code max-pixels}: 디코딩 전 헤더로 거르는 가로 × 세로 상한. 기본 50,000,000 (약 8,000 × 6,000. 폰 카메라 최대치보다 크고 압축 폭탄은 막는 값, 가설)</li>
 * <li>{@code max-long-side}: 감지기·OCR에 넣기 전에 줄이는 장축 길이. 기본 2,000px (6.1절). CLOVA 권장 1,960px(r4 5절)로 바꿀 수 있다</li>
 * <li>{@code daily-limit}: 사용자당 하루(Asia/Seoul) 처리 장수. 기본 50 (6.4절 가설). 실패한 OCR 호출도 센다(비용은 들었으므로)</li>
 * </ul>
 */
@ConfigurationProperties(prefix = "app.capture")
public record CaptureProperties(DataSize maxImageBytes, long maxPixels, int maxLongSide, int dailyLimit) {

	public CaptureProperties {
		if (maxImageBytes == null || maxImageBytes.toBytes() <= 0) {
			maxImageBytes = DataSize.ofMegabytes(10);
		}
		if (maxPixels <= 0) {
			maxPixels = 50_000_000L;
		}
		if (maxLongSide <= 0) {
			maxLongSide = 2_000;
		}
		if (dailyLimit <= 0) {
			dailyLimit = 50;
		}
	}

}
