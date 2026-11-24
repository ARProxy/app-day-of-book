package com.fold8.reading.user;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalTime;

/**
 * {@code GET /api/me}: 내 설정 상태. 인증이 붙어 있는지 확인하는 가장 작은 API이기도 하다. anonKey는 내보내지 않는다.
 * {@code DELETE /api/me}: 탈퇴. 내 데이터를 모두 지운다 (D4).
 */
@RestController
public class MeController {

	private final UserRepository users;

	private final UserSettingsService userSettingsService;

	public MeController(UserRepository users, UserSettingsService userSettingsService) {
		this.users = users;
		this.userSettingsService = userSettingsService;
	}

	@GetMapping("/api/me")
	MeResponse me(@CurrentUser AuthenticatedUser current) {
		User user = users.findById(current.id()).orElseThrow();
		return new MeResponse(user.getNotifyTime(), user.isNotificationAgreed(), user.getOnboardedAt() != null,
				user.getCreatedAt());
	}

	/** 204. 지운 뒤에는 들고 있던 토큰도 함께 지워져 다음 요청부터 401이다. */
	@DeleteMapping("/api/me")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@CurrentUser AuthenticatedUser current) {
		userSettingsService.deleteAccount(current.id());
	}

	record MeResponse(LocalTime notifyTime, boolean notifyAgreed, boolean onboarded, Instant createdAt) {
	}

}
