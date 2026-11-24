package com.fold8.reading.home;

import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuoteRepository;
import com.fold8.reading.review.TodayService;
import com.fold8.reading.user.User;
import com.fold8.reading.user.UserRepository;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** D1 홈 한 화면에 필요한 것을 한 번에 (오늘의 문장 + 최근 문장 + 알림 상태). 요청 1번으로 홈이 그려진다. */
@Service
public class HomeService {

	/** 시안 D1의 "최근 저장한 문장" 수 (backend-design.md 5절: 5개). */
	public static final int RECENT_LIMIT = 5;

	private final TodayService todayService;

	private final QuoteRepository quotes;

	private final UserRepository users;

	public HomeService(TodayService todayService, QuoteRepository quotes, UserRepository users) {
		this.todayService = todayService;
		this.quotes = quotes;
		this.users = users;
	}

	@Transactional(readOnly = true)
	public HomeResponse home(Long userId) {
		User user = users.findById(userId).orElseThrow();
		List<Quote> recent = quotes.findRecentWithBook(userId, Limit.of(RECENT_LIMIT));
		Map<Long, Long> counts = reflectionCounts(recent);
		List<HomeResponse.RecentQuote> recentQuotes = recent.stream()
				.map(quote -> HomeResponse.RecentQuote.from(quote, counts.getOrDefault(quote.getId(), 0L)))
				.toList();
		return new HomeResponse(todayService.today(userId), recentQuotes,
				new HomeResponse.NotificationStatus(user.getNotifyTime(), user.isNotificationAgreed()));
	}

	private Map<Long, Long> reflectionCounts(List<Quote> recent) {
		Map<Long, Long> counts = new HashMap<>();
		if (recent.isEmpty()) {
			return counts;
		}
		List<Long> ids = recent.stream().map(Quote::getId).toList();
		for (Object[] row : quotes.countReflectionsByQuoteIds(ids)) {
			counts.put((Long) row[0], (Long) row[1]);
		}
		return counts;
	}

}
