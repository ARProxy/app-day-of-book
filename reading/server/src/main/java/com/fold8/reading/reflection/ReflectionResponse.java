package com.fold8.reading.reflection;

import java.time.Instant;

/** 타임라인의 생각 1개. {@code reviewStageAtWrite}로 "하루 뒤·사흘 뒤" 같은 표시를 만든다. */
public record ReflectionResponse(Long id, String body, int reviewStageAtWrite, Instant createdAt) {

	public static ReflectionResponse from(Reflection reflection) {
		return new ReflectionResponse(reflection.getId(), reflection.getBody(), reflection.getReviewStageAtWrite(),
				reflection.getCreatedAt());
	}

}
