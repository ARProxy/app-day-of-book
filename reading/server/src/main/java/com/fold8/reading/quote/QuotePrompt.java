package com.fold8.reading.quote;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

/** AI가 만든 곱씹기 질문 캐시. (quote_id, review_stage)마다 하나. */
@Entity
@Table(name = "quote_prompts")
public class QuotePrompt {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "quote_id", nullable = false)
	private Quote quote;

	@Column(name = "review_stage", nullable = false)
	private int reviewStage;

	@Column(name = "question", nullable = false, columnDefinition = "TEXT")
	private String question;

	@Column(name = "model", nullable = false, length = 100)
	private String model;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected QuotePrompt() {
	}

	public QuotePrompt(Quote quote, int reviewStage, String question, String model) {
		this.quote = quote;
		this.reviewStage = reviewStage;
		this.question = question;
		this.model = model;
	}

	@PrePersist
	void onCreate() {
		if (createdAt == null) {
			createdAt = Instant.now();
		}
	}

	public Long getId() {
		return id;
	}

	public Quote getQuote() {
		return quote;
	}

	public int getReviewStage() {
		return reviewStage;
	}

	public String getQuestion() {
		return question;
	}

	public String getModel() {
		return model;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
