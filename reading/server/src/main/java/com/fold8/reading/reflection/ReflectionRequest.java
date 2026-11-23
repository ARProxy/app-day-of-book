package com.fold8.reading.reflection;

import jakarta.validation.constraints.Size;

/**
 * {@code POST /api/quotes/{id}/reflections} 요청. {@code body}가 null이거나 공백만이면 건너뛰기다.
 * 상한 1,000자는 "한 줄"이라는 기획에 넉넉한 값 (가설).
 */
public record ReflectionRequest(@Size(max = MAX_BODY_LENGTH) String body) {

	public static final int MAX_BODY_LENGTH = 1000;

}
