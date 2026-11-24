package com.fold8.reading.quote;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 글귀 저장(B5), 상세(D2), 고치기·삭제(D2), 곱씹기 질문(C2). */
@RestController
@RequestMapping("/api/quotes")
public class QuoteController {

	private final QuoteService quoteService;

	private final QuoteWriteService quoteWriteService;

	public QuoteController(QuoteService quoteService, QuoteWriteService quoteWriteService) {
		this.quoteService = quoteService;
		this.quoteWriteService = quoteWriteService;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	QuoteCreateResponse create(@CurrentUser AuthenticatedUser current, @Valid @RequestBody QuoteCreateRequest request) {
		return quoteWriteService.create(current.id(), request);
	}

	@GetMapping("/{id}")
	QuoteDetailResponse detail(@CurrentUser AuthenticatedUser current, @PathVariable Long id) {
		return quoteService.detail(current.id(), id);
	}

	@PatchMapping("/{id}")
	QuoteSummary update(@CurrentUser AuthenticatedUser current, @PathVariable Long id,
			@Valid @RequestBody QuoteUpdateRequest request) {
		return quoteWriteService.update(current.id(), id, request);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@CurrentUser AuthenticatedUser current, @PathVariable Long id) {
		quoteWriteService.delete(current.id(), id);
	}

	@GetMapping("/{id}/prompt")
	PromptResponse prompt(@CurrentUser AuthenticatedUser current, @PathVariable Long id) {
		return quoteService.prompt(current.id(), id);
	}

}
