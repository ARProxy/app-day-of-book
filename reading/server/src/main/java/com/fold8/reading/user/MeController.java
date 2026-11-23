package com.fold8.reading.user;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalTime;

/** {@code GET /api/me}: 내 설정 상태. 인증이 붙어 있는지 확인하는 가장 작은 API이기도 하다. anonKey는 내보내지 않는다. */
@RestController
public class MeController {

	private final UserRepository users;

	public MeController(UserRepository users) {
		this.users = users;
	}

	@GetMapping("/api/me")
	MeResponse me(@CurrentUser AuthenticatedUser current) {
		User user = users.findById(current.id()).orElseThrow();
		return new MeResponse(user.getNotifyTime(), user.getNotifyAgreedAt() != null, user.getOnboardedAt() != null,
				user.getCreatedAt());
	}

	record MeResponse(LocalTime notifyTime, boolean notifyAgreed, boolean onboarded, Instant createdAt) {
	}

}
