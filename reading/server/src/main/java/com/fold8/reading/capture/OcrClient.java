package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.WordBox;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * 외부 OCR 서비스 (backend-design.md 6.1·6.3절). 어느 서비스를 쓸지는 8절 실물 시험 뒤 정한다.
 * 구현: {@link FakeOcrClient}(기본, {@code app.capture.ocr-client=fake}). 실제 구현은 키가 나오면 {@code real}로 붙인다 (RestClient).
 *
 * <p>입력은 서버가 장축을 줄인 뒤의 이미지다({@link ImagePreparer}). 돌려주는 단어 좌표는 그 이미지의 픽셀 좌표여야 하며,
 * 표시 감지기에도 같은 이미지가 들어가므로 좌표계가 저절로 맞는다 (D-I7c 메모의 "비율 맞추기"를 이렇게 풀었다).
 */
public interface OcrClient {

	/** {@code captures.provider}에 남길 이름 (예: fake, clova, google). */
	String provider();

	/**
	 * 글자와 단어 좌표를 읽는다. 글자가 하나도 없으면 줄이 빈 결과. 외부 오류는 {@code common.UpstreamException}으로 던진다.
	 */
	OcrResult recognize(OcrImage image);

	/** OCR에 보내는 이미지. {@code width}·{@code height}는 {@code bytes}를 디코딩한 크기와 같다. */
	record OcrImage(byte[] bytes, String mediaType, int width, int height) {

		public OcrImage {
			Objects.requireNonNull(bytes, "bytes");
			Objects.requireNonNull(mediaType, "mediaType");
		}

	}

	/** 읽은 글. 줄은 읽는 순서(위에서 아래), 줄 안의 단어도 읽는 순서. */
	record OcrResult(List<OcrLine> lines) {

		public static final OcrResult EMPTY = new OcrResult(List.of());

		public OcrResult {
			lines = List.copyOf(lines);
		}

		/** 모든 줄의 단어를 읽는 순서로 평탄하게. {@code MarkedWord.index}가 이 목록의 위치다. */
		public List<WordBox> words() {
			List<WordBox> all = new ArrayList<>();
			for (OcrLine line : lines) {
				all.addAll(line.words());
			}
			return all;
		}

	}

	/** 한 줄의 단어들. 비어 있지 않다. */
	record OcrLine(List<WordBox> words) {

		public OcrLine {
			if (words == null || words.isEmpty()) {
				throw new IllegalArgumentException("줄에는 단어가 하나 이상 있어야 한다");
			}
			words = List.copyOf(words);
		}

	}

}
