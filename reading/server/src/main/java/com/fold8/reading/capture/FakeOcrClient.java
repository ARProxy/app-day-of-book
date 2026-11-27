package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.PixelRect;
import com.fold8.reading.capture.detect.WordBox;

import java.util.ArrayList;
import java.util.List;

/**
 * 테스트·로컬 개발용 가짜 OCR. 이미지 내용과 상관없이 정해진 글(윤동주 「새로운 길」 앞부분, 저작권 만료 — 설계 9.1절 기준)을
 * 이미지 크기에 맞춰 줄 단위로 배치한 단어 상자로 돌려준다. 미니앱(B3 화면)이 실제 OCR 없이도 "전체 글 + 구간 후보" 응답 모양을 볼 수 있게 한다.
 *
 * <p>배치: 왼쪽 여백은 폭의 8%, 첫 줄은 높이의 12%부터 8% 간격. 글자 한 칸은 "가장 긴 줄이 폭 84% 안에 들어가는 크기"와
 * "높이의 4%" 중 작은 쪽. 띄어쓰기는 글자 칸의 절반.
 */
public final class FakeOcrClient implements OcrClient {

	public static final String PROVIDER = "fake";

	static final List<String> LINES = List.of(
			"내를 건너서 숲으로",
			"고개를 넘어서 마을로",
			"어제도 가고 오늘도 갈",
			"나의 길 새로운 길");

	@Override
	public String provider() {
		return PROVIDER;
	}

	@Override
	public OcrResult recognize(OcrImage image) {
		int width = image.width();
		int height = image.height();
		int longest = LINES.stream().mapToInt(String::length).max().orElse(1);
		int glyph = Math.max(1, (int) Math.min(height * 0.04, width * 0.84 / longest));
		int left = (int) (width * 0.08);
		List<OcrLine> lines = new ArrayList<>();
		for (int i = 0; i < LINES.size(); i++) {
			int top = (int) (height * (0.12 + 0.08 * i));
			if (top + glyph > height) {
				break;
			}
			List<WordBox> words = new ArrayList<>();
			int x = left;
			for (String word : LINES.get(i).split(" ")) {
				int w = word.length() * glyph;
				words.add(new WordBox(word, new PixelRect(x, top, w, glyph)));
				x += w + glyph / 2;
			}
			lines.add(new OcrLine(words));
		}
		return new OcrResult(lines);
	}

}
