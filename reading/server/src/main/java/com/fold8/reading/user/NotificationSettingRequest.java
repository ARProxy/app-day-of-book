package com.fold8.reading.user;

import jakarta.validation.constraints.NotNull;

import java.time.LocalTime;

/**
 * {@code PUT /api/settings/notification} 요청.
 * <ul>
 * <li>{@code enabled=true} + {@code notifyTime}: 알림 켜기 (동의 창 결과 {@code newAgreement}, 또는 D4에서 시각만 바꾸기)</li>
 * <li>{@code enabled=false}: 알림 끄기 = 동의 철회 ({@code agreementRejected} 또는 D4에서 끔). {@code notifyTime}은 무시한다</li>
 * </ul>
 * {@code notifyTime}은 Asia/Seoul 기준 "HH:mm". 초 이하는 버린다.
 */
public record NotificationSettingRequest(@NotNull Boolean enabled, LocalTime notifyTime) {
}
