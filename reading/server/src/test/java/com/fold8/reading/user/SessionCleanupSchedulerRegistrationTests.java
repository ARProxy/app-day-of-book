package com.fold8.reading.user;

import com.fold8.reading.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.scheduling.config.CronTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.test.annotation.DirtiesContext;

import java.time.LocalTime;
import java.time.Month;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 테스트 프로필은 {@code app.session.cleanup-cron=-}로 스케줄러를 끄므로(D-I4c), 등록 자체는 cron을 켠 별도 컨텍스트에서 본다.
 * <p>
 * D-I4d: 이 컨텍스트가 다른 테스트의 공유 DB를 건드리지 않도록 두 겹으로 막는다.
 * <ol>
 * <li>{@link DirtiesContext}로 클래스가 끝나면 컨텍스트를 닫는다 — 캐시에 남아 JVM 종료까지 스케줄러가 살아 있지 않게.</li>
 * <li>cron은 운영 기본값(04:30 KST) 대신 2월 29일 자정이라는 테스트 전용 값을 쓴다 — 컨텍스트가 살아 있는 몇 초 사이에
 * 실행 시각과 겹칠 가능성을 없앤다. 다음 실행이 윤년 2/29 자정임을 테스트로도 확인한다.</li>
 * </ol>
 * 운영 기본값(04:30 KST)이 설정 파일에 있는지는 cron 식 자체가 아니라 {@code application.properties}가 책임지므로 여기서 보지 않는다.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.session.cleanup-cron=" + SessionCleanupSchedulerRegistrationTests.TEST_CRON)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class SessionCleanupSchedulerRegistrationTests {

	/** 2월 29일 00:00 KST — 테스트가 도는 동안 실행될 수 없는 시각 (4년에 한 번, 자정) */
	static final String TEST_CRON = "0 0 0 29 2 *";

	@Autowired
	List<ScheduledTaskHolder> scheduledTaskHolders;

	@Test
	void cron을_주면_만료_세션_정리가_등록된다() {
		List<String> crons = scheduledTaskHolders.stream()
				.flatMap(holder -> holder.getScheduledTasks().stream())
				.map(task -> task.getTask())
				.filter(CronTask.class::isInstance)
				.map(task -> ((CronTask) task).getExpression())
				.toList();
		assertThat(crons).containsExactly(TEST_CRON);
	}

	@Test
	void 테스트용_cron의_다음_실행은_2월_29일_자정이다() {
		// 매일 도는 운영 cron과 달리 4년에 한 번(윤년 2/29 00:00 KST)만 맞는 시각이라, 테스트 중 실행될 일이 없다.
		// (유일한 겹침 창인 윤년 2/29 00:00에도 @DirtiesContext가 컨텍스트를 닫고, 만료 세션 삭제는 되돌릴 데이터가 아니다.)
		ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Seoul"));
		ZonedDateTime next = CronExpression.parse(TEST_CRON).next(now);
		assertThat(next).isNotNull();
		assertThat(next).isAfter(now);
		assertThat(next.getMonth()).isEqualTo(Month.FEBRUARY);
		assertThat(next.getDayOfMonth()).isEqualTo(29);
		assertThat(next.toLocalTime()).isEqualTo(LocalTime.MIDNIGHT);
	}

}
