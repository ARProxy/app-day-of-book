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

	/** 알림 동의 철회 시각 (backend-design.md 3.1절 A안). 다시 동의하면 null로 돌아간다. */
	@Column(name = "notify_revoked_at")
	private Instant notifyRevokedAt;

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

	public Instant getNotifyRevokedAt() {
		return notifyRevokedAt;
	}

	/** 동의했고 철회하지 않았다. 발송 조건의 사용자 쪽 절반 (나머지는 notify_time). */
	public boolean isNotificationAgreed() {
		return notifyAgreedAt != null && notifyRevokedAt == null;
	}

	/** 알림 시각을 켠다. 동의 시각을 새로 적고 철회 기록은 지운다 (다시 켤 때는 동의 창을 다시 띄운다). */
	public void enableNotification(LocalTime notifyTime, Instant agreedAt) {
		this.notifyTime = notifyTime;
		this.notifyAgreedAt = agreedAt;
		this.notifyRevokedAt = null;
	}

	/** 동의 상태는 건드리지 않고 알림 시각만 바꾼다 (D4에서 시각 변경, 또는 동의한 적 없는 사용자의 끄기). */
	public void changeNotifyTime(LocalTime notifyTime) {
		this.notifyTime = notifyTime;
	}

	/** 동의 철회(agreementRejected 또는 D4에서 알림 끔). 시각을 남기고 알림 시각을 지운다. */
	public void revokeNotification(Instant revokedAt) {
		this.notifyTime = null;
		this.notifyRevokedAt = revokedAt;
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
