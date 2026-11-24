package com.fold8.reading.user;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** A4·D4: {@code PUT /api/settings/notification}. 동의 창 결과({@code newAgreement}/{@code agreementRejected})와 알림 시각을 기록한다. */
@RestController
public class NotificationSettingController {

	private final UserSettingsService userSettingsService;

	public NotificationSettingController(UserSettingsService userSettingsService) {
		this.userSettingsService = userSettingsService;
	}

	@PutMapping("/api/settings/notification")
	NotificationSettingResponse update(@CurrentUser AuthenticatedUser current,
			@Valid @RequestBody NotificationSettingRequest request) {
		return userSettingsService.updateNotification(current.id(), request);
	}

}
