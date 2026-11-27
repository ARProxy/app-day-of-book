package com.fold8.reading.capture.detect;

import java.util.Objects;

/**
 * OCR이 돌려준 단어 하나: 글자와 이미지 픽셀 좌표의 상자. 목록의 순서가 읽는 순서다(D-I8의 구간 묶기가 이 순서를 쓴다).
 *
 * <p>좌표는 표시 감지기({@link HighlightDetector}, {@link UnderlineDetector})에 넣은 것과 같은 이미지 기준이어야 한다.
 * OCR 서비스가 원본 좌표를 주면 호출하는 쪽(D-I8)이 축소 비율을 맞춘다.
 */
public record WordBox(String text, PixelRect rect) {

	public WordBox {
		Objects.requireNonNull(text, "text");
		Objects.requireNonNull(rect, "rect");
	}

}
