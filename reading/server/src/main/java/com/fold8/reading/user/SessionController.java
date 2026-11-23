package com.fold8.reading.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

/** 진입 화면: {@code POST /api/session}. 인증이 필요 없는 유일한 API다. */
@RestController
public class SessionController {

	private final SessionService sessionService;

	public SessionController(SessionService sessionService) {
		this.sessionService = sessionService;
	}

	@PostMapping("/api/session")
	@ResponseStatus(HttpStatus.CREATED)
	SessionResponse create(@Valid @RequestBody SessionRequest request) {
		SessionService.IssuedSession issued = sessionService.issue(request.authCode());
		return new SessionResponse(issued.token(), issued.expiresAt(), issued.newUser());
	}

	/** @param authCode SDK {@code createAnonymousKeyAuthCode()} 결과 */
	record SessionRequest(@NotBlank @Size(max = 2000) String authCode) {
	}

	/**
	 * @param token 이후 요청의 {@code Authorization: Bearer} 값. 서버는 저장하지 않으니 잃으면 다시 발급한다
	 * @param expiresAt 만료 시각(UTC)
	 * @param newUser 처음 온 사용자면 true (온보딩 A1 화면 분기용)
	 */
	record SessionResponse(String token, Instant expiresAt, boolean newUser) {
	}

}
