package com.fold8.reading.quote;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface QuotePromptRepository extends JpaRepository<QuotePrompt, Long> {

	Optional<QuotePrompt> findByQuoteIdAndReviewStage(Long quoteId, int reviewStage);

}
