package com.fold8.reading.review;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** C1 오늘의 문장. */
@RestController
public class TodayController {

	private final TodayService todayService;

	public TodayController(TodayService todayService) {
		this.todayService = todayService;
	}

	@GetMapping("/api/today")
	TodayResponse today(@CurrentUser AuthenticatedUser current) {
		return todayService.today(current.id());
	}

}
