package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.MarkedWord;
import com.fold8.reading.capture.detect.WordBox;

import java.awt.image.BufferedImage;
import java.util.List;

/**
 * 표시 감지 + 겹침 판정 한 묶음 (D-I7a·b·c). {@link CaptureService}는 전처리({@link ImagePreparer})를 거친 이미지만 여기에 넣는다.
 * 인터페이스로 둔 이유: 테스트가 감지기에 실제로 들어간 이미지 크기를 기록해 "장축 축소를 반드시 거친다"를 확인할 수 있게.
 * 기본 구현은 {@link CaptureConfiguration#markFinder()}.
 */
@FunctionalInterface
public interface MarkFinder {

	/** @param words OCR 단어 상자, 읽는 순서. {@code image}와 같은 좌표계 */
	List<MarkedWord> find(BufferedImage image, List<WordBox> words);

}
