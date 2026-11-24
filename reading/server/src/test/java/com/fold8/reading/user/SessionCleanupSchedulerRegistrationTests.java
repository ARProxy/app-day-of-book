package com.fold8.reading.user;

import com.fold8.reading.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.scheduling.config.CronTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 테스트 프로필은 {@code app.session.cleanup-cron=-}로 스케줄러를 끄므로(D-I4c), 등록 자체는 cron을 운영 기본값으로 되돌린 별도 컨텍스트에서 본다.
 * 다른 테스트가 도는 컨텍스트에는 영향이 없다 (여기서 등록된 cron은 새벽 4:30 KST에만 돌고 컨텍스트는 테스트가 끝나면 닫힌다).
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.session.cleanup-cron=0 30 4 * * *")
class SessionCleanupSchedulerRegistrationTests {

	@Autowired
	List<ScheduledTaskHolder> scheduledTaskHolders;

	@Test
	void cron을_주면_만료_세션_정리가_하루_1회로_등록된다() {
		List<String> crons = scheduledTaskHolders.stream()
				.flatMap(holder -> holder.getScheduledTasks().stream())
				.map(task -> task.getTask())
				.filter(CronTask.class::isInstance)
				.map(task -> ((CronTask) task).getExpression())
				.toList();
		assertThat(crons).containsExactly("0 30 4 * * *");
	}

}
