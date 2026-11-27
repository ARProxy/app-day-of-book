package com.fold8.reading.capture;

import com.fold8.reading.capture.detect.MarkType;

import java.util.List;
import java.util.Set;

/**
 * {@code POST /api/captures} 응답 (backend-design.md 5절 B1~B3, 6.1절 "응답: 전체 글 + 구간 후보").
 *
 * @param captureId 통계 행 id (문제 추적용. 이미지·글은 서버에 없다)
 * @param text      OCR 전체 글. 줄은 {@code \n}, 줄 안의 단어는 공백으로 이었다. 응답으로만 돌려주고 저장하지 않는다
 * @param spans     표시된 구간 후보. 읽는 순서. 표시가 없으면 빈 목록(시안 B3는 전체 글만 보여 주고 사용자가 고른다)
 */
public record CaptureResponse(Long captureId, String text, List<Span> spans) {

	/**
	 * @param text           구간 글 ({@code text.substring(start, end)}와 같다. 줄을 넘으면 {@code \n}이 들어 있다)
	 * @param start          {@code text}에서의 시작 위치(포함)
	 * @param end            끝 위치(제외)
	 * @param firstWordIndex 평탄한 단어 목록에서 첫 단어 위치
	 * @param lastWordIndex  마지막 단어 위치(포함)
	 * @param marks          구간 안 단어들의 표시 종류 합집합
	 */
	public record Span(String text, int start, int end, int firstWordIndex, int lastWordIndex, Set<MarkType> marks) {
	}

}
