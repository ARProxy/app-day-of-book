package com.fold8.reading.capture;

import com.fold8.reading.capture.OcrClient.OcrLine;
import com.fold8.reading.capture.detect.MarkType;
import com.fold8.reading.capture.detect.MarkedWord;
import com.fold8.reading.capture.detect.WordBox;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;

/**
 * 구간 묶기 (backend-design.md 6.1절 "읽는 순서로 이어진 표시 단어를 한 구간으로", 6.2절 "줄을 넘어 이어지면 하나로").
 *
 * <p>전체 글은 줄을 {@code \n}, 줄 안의 단어를 공백으로 이어 만들고, 단어마다 글 안의 시작 위치를 기억해 둔다.
 * 표시된 단어({@link MarkedWord#index()})가 평탄한 단어 목록에서 연속이면 한 구간이다 — 줄 끝 단어와 다음 줄 첫 단어도 연속이므로
 * 줄을 넘어 이어진다. 한 단어만 표시돼도 구간이다. 앞뒤 문장 끝까지 넓히는 일은 사용자 몫(시안 B3 "넓혀서 고르기", 가설).
 */
final class CaptureText {

	private CaptureText() {
	}

	record Built(String text, List<CaptureResponse.Span> spans) {
	}

	static Built build(List<OcrLine> lines, List<MarkedWord> marked) {
		StringBuilder text = new StringBuilder();
		List<Integer> starts = new ArrayList<>();
		List<WordBox> words = new ArrayList<>();
		for (int l = 0; l < lines.size(); l++) {
			if (l > 0) {
				text.append('\n');
			}
			List<WordBox> lineWords = lines.get(l).words();
			for (int i = 0; i < lineWords.size(); i++) {
				if (i > 0) {
					text.append(' ');
				}
				starts.add(text.length());
				text.append(lineWords.get(i).text());
				words.add(lineWords.get(i));
			}
		}

		List<CaptureResponse.Span> spans = new ArrayList<>();
		int first = -1;
		int last = -1;
		EnumSet<MarkType> marks = EnumSet.noneOf(MarkType.class);
		for (MarkedWord m : marked) {
			if (first >= 0 && m.index() == last + 1) {
				last = m.index();
				marks.addAll(m.marks());
				continue;
			}
			if (first >= 0) {
				spans.add(span(text, starts, words, first, last, marks));
			}
			first = m.index();
			last = m.index();
			marks = EnumSet.copyOf(m.marks());
		}
		if (first >= 0) {
			spans.add(span(text, starts, words, first, last, marks));
		}
		return new Built(text.toString(), List.copyOf(spans));
	}

	private static CaptureResponse.Span span(StringBuilder text, List<Integer> starts, List<WordBox> words, int first, int last,
			EnumSet<MarkType> marks) {
		int start = starts.get(first);
		int end = starts.get(last) + words.get(last).text().length();
		return new CaptureResponse.Span(text.substring(start, end), start, end, first, last, EnumSet.copyOf(marks));
	}

}
