package com.fold8.reading.review;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/**
 * A1·A2 첫 체험: 시작 묶음 문장 1개와 질문. {@code GET /api/today}가 STARTER일 때와 같은 문장이 나온다
 * (같은 사용자·같은 날이면 같은 문장). 시작 묶음이 비어 있으면 {@code starter}는 null.
 */
@RestController
public class StarterController {

	private final TodayService todayService;

	public StarterController(TodayService todayService) {
		this.todayService = todayService;
	}

	@GetMapping("/api/starter")
	StarterResponse starter(@CurrentUser AuthenticatedUser current) {
		LocalDate today = todayService.today();
		return new StarterResponse(today, todayService.starter(current.id(), today).orElse(null));
	}

	record StarterResponse(LocalDate date, TodayResponse.Starter starter) {
	}

}
