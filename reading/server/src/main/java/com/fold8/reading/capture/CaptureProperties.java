package com.fold8.reading.capture;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;

/**
 * {@code app.capture.*} 글귀 사진 처리 설정 (backend-design.md 6.1·6.4절).
 * <ul>
 * <li>{@code max-image-bytes}: 업로드 1장 상한. 기본 10MB (6.4절 가설). 서블릿 {@code spring.servlet.multipart.max-file-size}와 맞춘다.
 * 413 응답의 안내 문구는 {@link #imageTooLargeMessage()}가 이 값에서 만든다 — 숫자를 손으로 적은 문구를 두지 않는다(D-I30)</li>
 * <li>{@code max-pixels}: 디코딩 전 헤더로 거르는 가로 × 세로 상한. 기본 25,000,000 (D-I30, 5천만에서 내림). 근거(6.4절 구현 메모):
 * 디코딩한 {@code BufferedImage}는 픽셀당 3~4바이트(16비트 PNG는 8바이트)라 2,500만 픽셀이면 요청 1건당 75~100MB(최악 200MB).
 * 운영 힙은 컨테이너 768MB의 75% ≈ 576MB라 5천만(150~200MB, 최악 400MB)은 요청 2건이 겹치면 힙을 넘긴다. 2,500만은 폰 기본 촬영
 * 최대치인 24MP(5,712×4,284 ≈ 2,447만)를 통과시키고 48·50MP 모드(약 4,800만~5,000만)는 거른다</li>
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
			maxPixels = 25_000_000L;
		}
		if (maxLongSide <= 0) {
			maxLongSide = 2_000;
		}
		if (dailyLimit <= 0) {
			dailyLimit = 50;
		}
	}

	/**
	 * 바이트 상한을 넘는 업로드에 돌려줄 413 안내 문구. 서비스 안의 바이트 검사와 서블릿 멀티파트 상한 초과가 같은 문구를 쓴다.
	 * 상한이 MB 단위로 딱 떨어지면 MB, 아니면 KB, 그것도 아니면 바이트로 적는다.
	 */
	public String imageTooLargeMessage() {
		return "이미지는 " + describe(maxImageBytes) + "까지 올릴 수 있습니다.";
	}

	private static String describe(DataSize size) {
		long bytes = size.toBytes();
		if (bytes % DataSize.ofMegabytes(1).toBytes() == 0) {
			return size.toMegabytes() + "MB";
		}
		if (bytes % DataSize.ofKilobytes(1).toBytes() == 0) {
			return size.toKilobytes() + "KB";
		}
		return bytes + "B";
	}

}
