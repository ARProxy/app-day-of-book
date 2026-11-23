package com.fold8.reading.notification;

import com.fold8.reading.quote.Quote;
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

/** 알림 발송 기록. (user_id, send_date) 유일 제약으로 하루 1회를 보장한다. */
@Entity
@Table(name = "notifications")
public class Notification {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	/** 보낸 문장. 글귀가 지워지면 null이 된다 (ON DELETE SET NULL). */
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "quote_id")
	private Quote quote;

	/** Asia/Seoul 기준 발송 날짜. */
	@Column(name = "send_date", nullable = false)
	private LocalDate sendDate;

	@Column(name = "sent_at")
	private Instant sentAt;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(name = "status", nullable = false, length = 20)
	private NotificationStatus status;

	@Column(name = "error", length = 1000)
	private String error;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected Notification() {
	}

	public Notification(User user, Quote quote, LocalDate sendDate) {
		this.user = user;
		this.quote = quote;
		this.sendDate = sendDate;
		this.status = NotificationStatus.PENDING;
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

	public Quote getQuote() {
		return quote;
	}

	public LocalDate getSendDate() {
		return sendDate;
	}

	public Instant getSentAt() {
		return sentAt;
	}

	public NotificationStatus getStatus() {
		return status;
	}

	public String getError() {
		return error;
	}

	public void markSent(Instant sentAt) {
		this.status = NotificationStatus.SENT;
		this.sentAt = sentAt;
		this.error = null;
	}

	public void markFailed(String error) {
		this.status = NotificationStatus.FAILED;
		this.error = error == null ? null : error.substring(0, Math.min(error.length(), 1000));
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
