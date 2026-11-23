package com.fold8.reading.notification;

/** 알림 발송 상태. */
public enum NotificationStatus {
	/** 발송 예약 (행을 먼저 넣어 하루 1회를 잠근다) */
	PENDING,
	/** 발송 성공 */
	SENT,
	/** 재시도까지 실패 */
	FAILED
}
