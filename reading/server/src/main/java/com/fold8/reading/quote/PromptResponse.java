package com.fold8.reading.quote;

import java.time.Instant;

/** {@code GET /api/quotes/{id}/prompt} (C2). {@code model}은 어느 생성기가 만든 질문인지(가짜·정해진 풀·LLM). */
public record PromptResponse(Long quoteId, int reviewStage, String question, String model, Instant createdAt) {

	static PromptResponse from(Long quoteId, QuotePrompt prompt) {
		return new PromptResponse(quoteId, prompt.getReviewStage(), prompt.getQuestion(), prompt.getModel(),
				prompt.getCreatedAt());
	}

}
