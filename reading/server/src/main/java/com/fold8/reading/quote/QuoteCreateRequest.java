package com.fold8.reading.quote;

import com.fold8.reading.reflection.ReflectionRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * {@code POST /api/quotes} 요청 (B5 저장).
 * <ul>
 * <li>{@code text}: 글귀 본문, 필수, 앞뒤 공백을 지우고 최대 {@value #MAX_TEXT_LENGTH}자</li>
 * <li>{@code inputType}: 어떻게 넣었는지 (PHOTO·SCREENSHOT·MANUAL·STARTER), 필수</li>
 * <li>{@code bookId}: 검색({@code GET /api/books})이나 최근 책에서 고른 책. 없으면 책 없이 저장</li>
 * <li>{@code book}: 검색에 없어 직접 적은 책. {@code bookId}와 함께 보내면 400 {@code BOOK_CONFLICT}</li>
 * <li>{@code page}: 쪽수(선택, 1 이상)</li>
 * <li>{@code firstReflection}: 저장하며 남기는 첫 생각(선택). 공백만이면 저장하지 않는다</li>
 * </ul>
 * 형식 오류는 모두 400 {@code BAD_REQUEST}.
 */
public record QuoteCreateRequest(@NotBlank @Size(max = MAX_TEXT_LENGTH) String text, @NotNull InputType inputType,
		Long bookId, @Valid ManualBook book, @Positive Integer page,
		@Size(max = ReflectionRequest.MAX_BODY_LENGTH) String firstReflection) {

	/** 글귀 한 개의 상한. 책 한 쪽이 보통 600~900자라 한 쪽 남짓이면 충분하다고 봤다 (가설). */
	public static final int MAX_TEXT_LENGTH = 2000;

	/** 직접 적은 책. 지은이는 선택. */
	public record ManualBook(@NotBlank @Size(max = 500) String title, @Size(max = 300) String author) {
	}

}
