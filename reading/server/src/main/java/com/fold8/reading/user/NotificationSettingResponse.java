package com.fold8.reading.user;

import java.time.Instant;
import java.time.LocalTime;

/** 알림 설정 결과. {@code notifyAgreed}는 "동의했고 철회하지 않음" (backend-design.md 3.1절 A안). */
public record NotificationSettingResponse(LocalTime notifyTime, boolean notifyAgreed, Instant notifyAgreedAt,
		Instant notifyRevokedAt) {

	static NotificationSettingResponse from(User user) {
		return new NotificationSettingResponse(user.getNotifyTime(), user.isNotificationAgreed(), user.getNotifyAgreedAt(),
				user.getNotifyRevokedAt());
	}

}
