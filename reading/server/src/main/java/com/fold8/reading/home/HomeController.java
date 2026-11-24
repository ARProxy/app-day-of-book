package com.fold8.reading.home;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** D1 홈. */
@RestController
public class HomeController {

	private final HomeService homeService;

	public HomeController(HomeService homeService) {
		this.homeService = homeService;
	}

	@GetMapping("/api/home")
	HomeResponse home(@CurrentUser AuthenticatedUser current) {
		return homeService.home(current.id());
	}

}
