package com.fold8.reading.quote;

import com.fold8.reading.reflection.ReflectionResponse;

import java.util.List;

/** {@code GET /api/quotes/{id}} (D2). 생각은 오래된 순이고 마지막이 가장 최근 것이다. */
public record QuoteDetailResponse(QuoteSummary quote, List<ReflectionResponse> reflections) {
}
