package com.fold8.reading.capture.detect;

/** 단어에 얹힌 표시의 종류. 한 단어에 둘 다 있을 수 있다. */
public enum MarkType {
	/** 형광펜·전자책 하이라이트 (색 영역이 단어 상자를 덮음). */
	HIGHLIGHT,
	/** 밑줄 (단어 상자 바로 아래 가로선). */
	UNDERLINE
}
