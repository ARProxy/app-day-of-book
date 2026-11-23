package com.fold8.reading.capture;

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

/**
 * 이미지 처리 기록. 원본 이미지와 OCR 전체 글은 저장하지 않고 처리 결과의 통계만 남긴다
 * (하루 50장 제한, 비용·품질 측정용).
 */
@Entity
@Table(name = "captures")
public class Capture {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(name = "status", nullable = false, length = 20)
	private CaptureStatus status;

	/** OCR 서비스 이름 (예: clova, google). 선택은 8절 시험 뒤. */
	@Column(name = "provider", length = 30)
	private String provider;

	@Column(name = "ocr_ms")
	private Integer ocrMs;

	@Column(name = "marked_spans_count")
	private Integer markedSpansCount;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected Capture() {
	}

	public Capture(User user, CaptureStatus status, String provider, Integer ocrMs, Integer markedSpansCount) {
		this.user = user;
		this.status = status;
		this.provider = provider;
		this.ocrMs = ocrMs;
		this.markedSpansCount = markedSpansCount;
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

	public CaptureStatus getStatus() {
		return status;
	}

	public String getProvider() {
		return provider;
	}

	public Integer getOcrMs() {
		return ocrMs;
	}

	public Integer getMarkedSpansCount() {
		return markedSpansCount;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
