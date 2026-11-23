package com.fold8.reading.reflection;

import com.fold8.reading.quote.Quote;
import com.fold8.reading.user.User;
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

/** 글귀에 남긴 생각. 쓴 시점의 review_stage를 함께 둬서 "N주 전의 나" 타임라인을 만든다. */
@Entity
@Table(name = "reflections")
public class Reflection {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "quote_id", nullable = false)
	private Quote quote;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@Column(name = "body", nullable = false, columnDefinition = "TEXT")
	private String body;

	@Column(name = "review_stage_at_write", nullable = false)
	private int reviewStageAtWrite;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected Reflection() {
	}

	public Reflection(Quote quote, User user, String body, int reviewStageAtWrite) {
		this.quote = quote;
		this.user = user;
		this.body = body;
		this.reviewStageAtWrite = reviewStageAtWrite;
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

	public User getUser() {
		return user;
	}

	public String getBody() {
		return body;
	}

	public int getReviewStageAtWrite() {
		return reviewStageAtWrite;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
