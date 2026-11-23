package com.fold8.reading.quote;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 글귀 상세(D2)와 곱씹기 질문(C2). 저장·수정·삭제는 D-I4. */
@RestController
@RequestMapping("/api/quotes")
public class QuoteController {

	private final QuoteService quoteService;

	public QuoteController(QuoteService quoteService) {
		this.quoteService = quoteService;
	}

	@GetMapping("/{id}")
	QuoteDetailResponse detail(@CurrentUser AuthenticatedUser current, @PathVariable Long id) {
		return quoteService.detail(current.id(), id);
	}

	@GetMapping("/{id}/prompt")
	PromptResponse prompt(@CurrentUser AuthenticatedUser current, @PathVariable Long id) {
		return quoteService.prompt(current.id(), id);
	}

}
