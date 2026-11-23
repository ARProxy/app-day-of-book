package com.fold8.reading.quote;

import java.util.List;
import java.util.Optional;

/**
 * 곱씹기 질문 생성기 (reading/research/r3-ai.md 6.1절 제안을 MVP 범위로 줄인 것).
 * 실패·시간 초과·상한 초과면 {@code empty}를 돌려주고 호출자가 {@link FixedPoolPromptGenerator}로 폴백한다.
 * 구현: {@code fixed}(정해진 질문 풀, 기본) · 테스트용 가짜. LLM 구현은 대표가 질문 생성 방식을 정한 뒤 붙인다.
 */
public interface PromptGenerator {

	Optional<GeneratedPrompt> generate(PromptRequest request);

	/**
	 * @param quoteId 글귀 id (정해진 풀에서 고를 때 씨앗)
	 * @param quoteText 글귀 본문
	 * @param bookTitle 책 제목 (없으면 null)
	 * @param author 저자 (없으면 null)
	 * @param reviewStage 지금 단계 0~4
	 * @param previousReflections 이전 생각 (오래된 순, 최근 2개까지만 넘긴다)
	 */
	record PromptRequest(long quoteId, String quoteText, String bookTitle, String author, int reviewStage,
			List<String> previousReflections) {
	}

	/** @param model 캐시 행의 {@code quote_prompts.model}에 그대로 들어간다 (어느 생성기가 만들었는지 추적) */
	record GeneratedPrompt(String question, String model) {
	}

}
