package com.fold8.reading.quote;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * {@code PATCH /api/quotes/{id}} 요청 (D2 고치기). 고칠 수 있는 칸은 글귀·쪽수·책 세 가지뿐이고
 * <b>세 칸을 한 번에 그대로 보낸다</b>: {@code page}·{@code bookId}가 null이면 "없음"으로 바꾼다.
 * JSON에서 "안 보냄"과 "null"을 구분하려면 별도 라이브러리가 필요해서, 수정 화면이 폼 전체를 보내는 쪽으로 단순하게 정했다.
 * 간격 반복 상태(단계·돌아올 날)와 생각은 건드리지 않는다.
 */
public record QuoteUpdateRequest(@NotBlank @Size(max = QuoteCreateRequest.MAX_TEXT_LENGTH) String text, Long bookId,
		@Valid QuoteCreateRequest.ManualBook book, @Positive Integer page) {
}
