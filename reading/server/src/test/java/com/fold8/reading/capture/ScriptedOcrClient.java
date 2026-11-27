package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.PixelRect;
import com.fold8.reading.capture.detect.WordBox;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/**
 * 테스트가 결과를 미리 심어 두는 가짜 OCR. 받은 이미지를 기록하고({@link #received()}), 호출 시점에 할 일({@link #onCall})을 끼울 수 있다
 * (업로드 임시 폴더를 요청 처리 중에 들여다보는 디스크 테스트용). 다음 호출에 던질 예외를 심을 수도 있다.
 */
public final class ScriptedOcrClient implements OcrClient {

	public static final String PROVIDER = "scripted";

	private OcrResult next = OcrResult.EMPTY;
	private RuntimeException failure;
	private final List<OcrImage> received = new ArrayList<>();
	private Consumer<OcrImage> onCall = image -> {
	};

	@Override
	public String provider() {
		return PROVIDER;
	}

	@Override
	public synchronized OcrResult recognize(OcrImage image) {
		received.add(image);
		onCall.accept(image);
		if (failure != null) {
			RuntimeException e = failure;
			failure = null;
			throw e;
		}
		return next;
	}

	public synchronized void reset() {
		next = OcrResult.EMPTY;
		failure = null;
		received.clear();
		onCall = image -> {
		};
	}

	public synchronized void willReturn(OcrResult result) {
		this.next = result;
	}

	/** 줄마다 단어 목록을 받아 결과로 심는다. */
	public void willReturnLines(List<List<WordBox>> lines) {
		willReturn(new OcrResult(lines.stream().map(OcrLine::new).toList()));
	}

	public synchronized void willThrow(RuntimeException e) {
		this.failure = e;
	}

	public synchronized void onCall(Consumer<OcrImage> hook) {
		this.onCall = hook;
	}

	public synchronized List<OcrImage> received() {
		return List.copyOf(received);
	}

	/** 단어 상자의 좌표를 비율대로 줄인다 (원본 좌표의 합성 페이지 상자를 축소 이미지 좌표로). */
	public static List<WordBox> scaled(List<WordBox> words, double ratio) {
		return words.stream().map(w -> new WordBox(w.text(), new PixelRect(
				(int) Math.round(w.rect().x() * ratio), (int) Math.round(w.rect().y() * ratio),
				Math.max(1, (int) Math.round(w.rect().width() * ratio)), Math.max(1, (int) Math.round(w.rect().height() * ratio)))))
				.toList();
	}

}
