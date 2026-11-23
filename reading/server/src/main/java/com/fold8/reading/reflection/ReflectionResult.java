package com.fold8.reading.reflection;

import java.time.LocalDate;

/**
 * 곱씹기를 마친 결과 (C3·C4). {@code skipped}면 {@code reflection}은 null.
 * {@code nextReviewAt}은 "이 문장은 N일 뒤, M월 D일에 다시 돌아와요"에 쓴다.
 */
public record ReflectionResult(boolean skipped, ReflectionResponse reflection, int reviewStage, int reviewCount,
		LocalDate nextReviewAt) {
}
