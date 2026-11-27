package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.HighlightDetector;
import com.fold8.reading.capture.detect.MarkedWord;
import com.fold8.reading.capture.detect.MarkedWordFinder;
import com.fold8.reading.capture.detect.UnderlineDetector;
import com.fold8.reading.capture.detect.WordBox;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.List;

/**
 * {@code app.capture.ocr-client=scripted}와 함께 쓴다(그래야 기본 fake 빈이 만들어지지 않는다). OCR은 {@link ScriptedOcrClient},
 * 감지 단계는 실제 감지기 앞에 "들어온 이미지 크기"를 기록하는 {@link RecordingMarkFinder}를 끼운다.
 */
@TestConfiguration(proxyBeanMethods = false)
public class CaptureTestConfiguration {

	@Bean
	@Primary
	ScriptedOcrClient scriptedOcrClient() {
		return new ScriptedOcrClient();
	}

	@Bean
	@Primary
	RecordingMarkFinder recordingMarkFinder() {
		return new RecordingMarkFinder();
	}

	/** 감지기(D-I7a·b·c)에 실제로 들어간 이미지의 크기를 기록한다. 장축 축소 단계를 거쳤는지 확인하는 유일한 관측점. */
	public static final class RecordingMarkFinder implements MarkFinder {

		public record Seen(int width, int height, int words) {
		}

		private final HighlightDetector highlights = new HighlightDetector();
		private final UnderlineDetector underlines = new UnderlineDetector();
		private final MarkedWordFinder finder = new MarkedWordFinder();
		private final List<Seen> seen = new ArrayList<>();

		@Override
		public synchronized List<MarkedWord> find(BufferedImage image, List<WordBox> words) {
			seen.add(new Seen(image.getWidth(), image.getHeight(), words.size()));
			return finder.find(words, highlights.detect(image), underlines.detect(image));
		}

		public synchronized List<Seen> seen() {
			return List.copyOf(seen);
		}

		public synchronized void reset() {
			seen.clear();
		}

	}

}
