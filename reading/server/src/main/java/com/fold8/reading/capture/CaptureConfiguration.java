package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.HighlightDetector;
import com.fold8.reading.capture.detect.MarkedWordFinder;
import com.fold8.reading.capture.detect.UnderlineDetector;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 글귀 사진 처리 부품. OCR은 {@code app.capture.ocr-client=fake}(기본값)이면 가짜. 실제 구현은 OCR 서비스가 정해지고(8절) 키가 나오면
 * {@code real} 값으로 붙인다 (RestClient).
 */
@Configuration(proxyBeanMethods = false)
public class CaptureConfiguration {

	@Bean
	@ConditionalOnProperty(name = "app.capture.ocr-client", havingValue = "fake", matchIfMissing = true)
	OcrClient fakeOcrClient() {
		return new FakeOcrClient();
	}

	@Bean
	ImagePreparer imagePreparer(CaptureProperties properties) {
		return new ImagePreparer(properties.maxLongSide(), properties.maxPixels());
	}

	/** 두 감지기 + 겹침 판정, 기본 임계값(설계 6.2절 가설, 8절에서 조정). 이미지는 한 번만 디코딩된 상태로 받는다. */
	@Bean
	MarkFinder markFinder() {
		HighlightDetector highlights = new HighlightDetector();
		UnderlineDetector underlines = new UnderlineDetector();
		MarkedWordFinder finder = new MarkedWordFinder();
		return (image, words) -> finder.find(words, highlights.detect(image), underlines.detect(image));
	}

}
