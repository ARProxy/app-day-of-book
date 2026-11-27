package com.fold8.reading.capture.detect;

import java.util.Set;

/**
 * 표시가 있다고 판정된 단어.
 *
 * @param index 입력 단어 목록({@code List<WordBox>})에서의 위치(0부터). 구간 묶기가 "이어진 단어"를 알아보는 데 쓴다
 * @param word  단어 자체
 * @param marks 어떤 표시인지. 비어 있지 않다
 */
public record MarkedWord(int index, WordBox word, Set<MarkType> marks) {

	public MarkedWord {
		if (index < 0) {
			throw new IllegalArgumentException("index는 0 이상: " + index);
		}
		if (marks == null || marks.isEmpty()) {
			throw new IllegalArgumentException("marks는 비어 있을 수 없다");
		}
		marks = Set.copyOf(marks);
	}

	public boolean has(MarkType type) {
		return marks.contains(type);
	}

}
