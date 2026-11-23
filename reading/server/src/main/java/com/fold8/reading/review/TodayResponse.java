package com.fold8.reading.review;

import com.fold8.reading.quote.QuoteSummary;

import java.time.LocalDate;

/**
 * {@code GET /api/today} (C1). {@code date}는 한국 기준 오늘.
 * <ul>
 * <li>{@code QUOTE}: 오늘 돌아온 내 글귀 ({@code quote})</li>
 * <li>{@code DONE}: 오늘 곱씹기를 이미 마쳤다 ({@code quote}는 마친 글귀, C4를 다시 그릴 때)</li>
 * <li>{@code STARTER}: 돌아올 글귀가 없어 시작 묶음 문장 1개 ({@code starter})</li>
 * <li>{@code NONE}: 둘 다 없다 (시작 묶음이 비어 있을 때만)</li>
 * </ul>
 */
public record TodayResponse(LocalDate date, Kind kind, QuoteSummary quote, Starter starter) {

	public enum Kind {
		QUOTE, DONE, STARTER, NONE
	}

	/** 시작 묶음 문장. 사용자 소유가 아니라 생각을 저장할 수 없고 질문도 캐시하지 않는다. */
	public record Starter(Long id, String text, String author, String work, String question) {
	}

}
