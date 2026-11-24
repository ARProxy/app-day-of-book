package com.fold8.reading.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

/**
 * 만료 세션 정리 (backend-design.md 3절). 하루 1회({@code app.session.cleanup-cron}, Asia/Seoul) 만료 시각이 지난 세션 행을 지운다.
 * 만료 세션은 인증 필터가 이미 거절하므로 이 작업은 저장 공간 정리일 뿐이고, 늦게 돌아도 보안에는 영향이 없다.
 * 서버 1대 전제 (여러 대면 중복 실행돼도 결과는 같다. 지울 행이 없을 뿐).
 * 테스트 프로필은 {@code app.session.cleanup-cron=-}로 등록을 끈다 (테스트 중 끼어들지 않게).
 */
@Component
public class SessionCleanupScheduler {

	private static final Logger log = LoggerFactory.getLogger(SessionCleanupScheduler.class);

	private final SessionRepository sessions;

	private final Clock clock;

	public SessionCleanupScheduler(SessionRepository sessions, Clock clock) {
		this.sessions = sessions;
		this.clock = clock;
	}

	@Scheduled(cron = "${app.session.cleanup-cron}", zone = "Asia/Seoul")
	public void run() {
		long deleted = deleteExpired();
		if (deleted > 0) {
			log.info("만료 세션 {}개 삭제", deleted);
		}
	}

	/**
	 * 지금(Clock) 기준 만료된 세션을 DELETE 한 문장으로 지우고 개수를 돌려준다.
	 * 만료 판정은 {@link Session#isExpired}와 같다 ({@code expires_at <= now}).
	 */
	@Transactional
	public long deleteExpired() {
		Instant now = clock.instant();
		return sessions.deleteAllExpired(now);
	}

}
