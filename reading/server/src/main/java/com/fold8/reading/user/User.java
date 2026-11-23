package com.fold8.reading.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.LocalTime;

/** 사용자. 토스 anonKey로 식별하고 이름·연락처 등 개인정보는 저장하지 않는다. */
@Entity
@Table(name = "users")
public class User {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "anon_key", nullable = false, length = 255)
	private String anonKey;

	@Column(name = "toss_user_key", length = 255)
	private String tossUserKey;

	/** Asia/Seoul 기준 알림 시:분. null이면 알림 끔. */
	@Column(name = "notify_time")
	private LocalTime notifyTime;

	@Column(name = "notify_agreed_at")
	private Instant notifyAgreedAt;

	@Column(name = "onboarded_at")
	private Instant onboardedAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected User() {
	}

	public User(String anonKey) {
		this.anonKey = anonKey;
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

	public String getAnonKey() {
		return anonKey;
	}

	public String getTossUserKey() {
		return tossUserKey;
	}

	public void setTossUserKey(String tossUserKey) {
		this.tossUserKey = tossUserKey;
	}

	public LocalTime getNotifyTime() {
		return notifyTime;
	}

	public Instant getNotifyAgreedAt() {
		return notifyAgreedAt;
	}

	/** 알림 시각을 켠다. 동의 시각을 함께 기록한다. */
	public void enableNotification(LocalTime notifyTime, Instant agreedAt) {
		this.notifyTime = notifyTime;
		this.notifyAgreedAt = agreedAt;
	}

	public void disableNotification() {
		this.notifyTime = null;
	}

	public Instant getOnboardedAt() {
		return onboardedAt;
	}

	public void markOnboarded(Instant at) {
		this.onboardedAt = at;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
