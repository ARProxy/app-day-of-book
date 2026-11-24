package com.fold8.reading.user;

import com.fold8.reading.common.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;

/** D4 설정 화면의 쓰기 두 가지: 알림 설정(동의·철회 기록)과 탈퇴(내 데이터 모두 삭제). */
@Service
public class UserSettingsService {

	private static final Logger log = LoggerFactory.getLogger(UserSettingsService.class);

	private final UserRepository users;

	private final Clock clock;

	public UserSettingsService(UserRepository users, Clock clock) {
		this.users = users;
		this.clock = clock;
	}

	/**
	 * 알림 켜기·끄기 (backend-design.md 3.1절 A안).
	 * <ul>
	 * <li>켜기: 이미 동의 중이면 시각만 바꾸고 동의 시각은 그대로 둔다. 처음이거나 철회한 뒤면 동의 시각을 새로 적고 철회 기록을 지운다
	 * (다시 켤 때는 미니앱이 동의 창을 다시 띄운다).</li>
	 * <li>끄기: 알림 시각을 지우고, 동의 중이었다면 철회 시각을 적는다. 동의한 적이 없으면(첫 동의 창에서 거절) 철회할 것이 없어 시각만 지운다.</li>
	 * </ul>
	 */
	@Transactional
	public NotificationSettingResponse updateNotification(Long userId, NotificationSettingRequest request) {
		User user = users.findById(userId).orElseThrow();
		Instant now = clock.instant();
		if (request.enabled()) {
			if (request.notifyTime() == null) {
				throw ApiException.badRequest("NOTIFY_TIME_REQUIRED", "알림을 켜려면 알림 시각(HH:mm)이 필요합니다.");
			}
			LocalTime notifyTime = request.notifyTime().truncatedTo(ChronoUnit.MINUTES);
			if (user.isNotificationAgreed()) {
				user.changeNotifyTime(notifyTime);
			}
			else {
				user.enableNotification(notifyTime, now);
			}
		}
		else if (user.isNotificationAgreed()) {
			user.revokeNotification(now);
		}
		else {
			user.changeNotifyTime(null);
		}
		return NotificationSettingResponse.from(user);
	}

	/**
	 * 탈퇴: users 행을 지우면 세션·글귀(지운 글귀 포함)·생각·질문 캐시·알림 기록·캡처 기록이 외래 키 {@code ON DELETE CASCADE}로 함께 지워진다
	 * (V1 스키마). 책은 공유 캐시라 남는다. 복구는 없다.
	 */
	@Transactional
	public void deleteAccount(Long userId) {
		users.findById(userId).ifPresent(user -> {
			users.delete(user);
			// anonKey는 남기지 않고 id만 로그에 둔다.
			log.info("사용자 {} 탈퇴: 데이터 삭제", user.getId());
		});
	}

}
