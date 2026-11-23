package com.fold8.reading.quote;

import com.fold8.reading.book.Book;
import com.fold8.reading.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.time.LocalDate;

/** 사용자가 저장한 글귀. 간격 반복 상태(review_stage, next_review_at)를 문장에 둔다. */
@Entity
@Table(name = "quotes")
public class Quote {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "book_id")
	private Book book;

	@Column(name = "text", nullable = false, columnDefinition = "TEXT")
	private String text;

	@Column(name = "page")
	private Integer page;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(name = "input_type", nullable = false, length = 20)
	private InputType inputType;

	@Column(name = "review_stage", nullable = false)
	private int reviewStage;

	/** Asia/Seoul 기준 다음 돌아오는 날. */
	@Column(name = "next_review_at", nullable = false)
	private LocalDate nextReviewAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "deleted_at")
	private Instant deletedAt;

	protected Quote() {
	}

	public Quote(User user, Book book, String text, Integer page, InputType inputType, LocalDate nextReviewAt) {
		this.user = user;
		this.book = book;
		this.text = text;
		this.page = page;
		this.inputType = inputType;
		this.reviewStage = 0;
		this.nextReviewAt = nextReviewAt;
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

	public User getUser() {
		return user;
	}

	public Book getBook() {
		return book;
	}

	public void setBook(Book book) {
		this.book = book;
	}

	public String getText() {
		return text;
	}

	public void setText(String text) {
		this.text = text;
	}

	public Integer getPage() {
		return page;
	}

	public void setPage(Integer page) {
		this.page = page;
	}

	public InputType getInputType() {
		return inputType;
	}

	public int getReviewStage() {
		return reviewStage;
	}

	public LocalDate getNextReviewAt() {
		return nextReviewAt;
	}

	/** 곱씹기를 남기거나 건너뛰면 한 단계 올리고 다음 돌아올 날을 정한다 (간격 계산은 D-I2 이후 서비스에서). */
	public void advanceReview(LocalDate nextReviewAt) {
		this.reviewStage++;
		this.nextReviewAt = nextReviewAt;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getDeletedAt() {
		return deletedAt;
	}

	public boolean isDeleted() {
		return deletedAt != null;
	}

	public void softDelete(Instant at) {
		this.deletedAt = at;
	}

}
