package com.fold8.reading.quote;

import com.fold8.reading.reflection.ReflectionResponse;

/** {@code POST /api/quotes} 응답 (201). {@code quote.nextReviewAt}이 B5의 "내일 다시 돌아와요". 첫 생각을 안 남겼으면 {@code firstReflection}은 null. */
public record QuoteCreateResponse(QuoteSummary quote, ReflectionResponse firstReflection) {
}
