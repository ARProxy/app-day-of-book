package com.fold8.reading.user;

import com.fold8.reading.FixedClockTestConfiguration;
import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.capture.Capture;
import com.fold8.reading.capture.CaptureRepository;
import com.fold8.reading.capture.CaptureStatus;
import com.fold8.reading.common.KoreaTime;
import com.fold8.reading.notification.Notification;
import com.fold8.reading.notification.NotificationRepository;
import com.fold8.reading.quote.InputType;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuotePrompt;
import com.fold8.reading.quote.QuotePromptRepository;
import com.fold8.reading.quote.QuoteRepository;
import com.fold8.reading.reflection.Reflection;
import com.fold8.reading.reflection.ReflectionRepository;
import com.fold8.reading.toss.FakeTossUserClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.scheduling.config.CronTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * D-I4a: PUT /api/settings/notification, DELETE /api/me, 만료 세션 정리(D-I4c: 벌크 삭제, 테스트 프로필에서 cron 끔).
 * 시계는 {@link FixedClockTestConfiguration}(2026-11-24 12:00 KST)로 고정해 동의·철회 시각과 만료 경계를 정확히 비교한다.
 */
@Import({ TestcontainersConfiguration.class, FixedClockTestConfiguration.class })
@SpringBootTest
@AutoConfigureMockMvc
class UserSettingsApiTests {

	@Autowired
	MockMvc mvc;

	@Autowired
	JsonMapper json;

	@Autowired
	UserRepository users;

	@Autowired
	SessionRepository sessions;

	@Autowired
	QuoteRepository quotes;

	@Autowired
	QuotePromptRepository quotePrompts;

	@Autowired
	ReflectionRepository reflections;

	@Autowired
	NotificationRepository notifications;

	@Autowired
	CaptureRepository captures;

	@Autowired
	SessionCleanupScheduler cleanup;

	@Autowired
	List<ScheduledTaskHolder> scheduledTaskHolders;

	@Autowired
	Clock clock;

	@Autowired
	TransactionTemplate tx;

	private record Account(String token, User user) {
	}

	private Account signUp() throws Exception {
		String anonKey = "anon-" + UUID.randomUUID();
		MvcResult result = mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.andExpect(status().isCreated())
				.andReturn();
		String token = json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8)).get("token").asString();
		return new Account(token, users.findByAnonKey(anonKey).orElseThrow());
	}

	private MockHttpServletRequestBuilder authed(MockHttpServletRequestBuilder request, Account account) {
		return request.header(HttpHeaders.AUTHORIZATION, "Bearer " + account.token());
	}

	private MockHttpServletRequestBuilder putSetting(Account account, String body) {
		return authed(put("/api/settings/notification"), account).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private User reload(Account account) {
		return users.findById(account.user().getId()).orElseThrow();
	}

	// ---- PUT /api/settings/notification ----

	@Test
	void 알림을_켜면_시각과_동의_시각이_기록되고_철회_기록은_없다() throws Exception {
		Account me = signUp();

		mvc.perform(putSetting(me, "{\"enabled\":true,\"notifyTime\":\"21:30\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.notifyTime").value("21:30:00"))
				.andExpect(jsonPath("$.notifyAgreed").value(true))
				.andExpect(jsonPath("$.notifyAgreedAt").value(FixedClockTestConfiguration.FIXED_NOW.toString()))
				.andExpect(jsonPath("$.notifyRevokedAt").doesNotExist());

		User user = reload(me);
		assertThat(user.getNotifyTime()).isEqualTo(LocalTime.of(21, 30));
		assertThat(user.getNotifyAgreedAt()).isEqualTo(FixedClockTestConfiguration.FIXED_NOW);
		assertThat(user.getNotifyRevokedAt()).isNull();
		assertThat(user.isNotificationAgreed()).isTrue();
		// 스케줄러 조회에 잡힌다.
		assertThat(users.findAllByNotifyTimeAndNotifyAgreedAtIsNotNullAndNotifyRevokedAtIsNull(LocalTime.of(21, 30)))
				.extracting(User::getId)
				.contains(user.getId());

		mvc.perform(authed(get("/api/me"), me))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.notifyTime").value("21:30:00"))
				.andExpect(jsonPath("$.notifyAgreed").value(true));
	}

	@Test
	void 알림을_끄면_시각이_지워지고_철회_시각이_남는다_다시_켜면_철회_기록이_지워진다() throws Exception {
		Account me = signUp();
		mvc.perform(putSetting(me, "{\"enabled\":true,\"notifyTime\":\"08:00\"}")).andExpect(status().isOk());

		mvc.perform(putSetting(me, "{\"enabled\":false}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.notifyTime").doesNotExist())
				.andExpect(jsonPath("$.notifyAgreed").value(false))
				.andExpect(jsonPath("$.notifyAgreedAt").value(FixedClockTestConfiguration.FIXED_NOW.toString()))
				.andExpect(jsonPath("$.notifyRevokedAt").value(FixedClockTestConfiguration.FIXED_NOW.toString()));

		User revoked = reload(me);
		assertThat(revoked.getNotifyTime()).isNull();
		assertThat(revoked.getNotifyRevokedAt()).isEqualTo(FixedClockTestConfiguration.FIXED_NOW);
		assertThat(revoked.getNotifyAgreedAt()).isEqualTo(FixedClockTestConfiguration.FIXED_NOW);
		assertThat(revoked.isNotificationAgreed()).isFalse();
		assertThat(users.findAllByNotifyTimeAndNotifyAgreedAtIsNotNullAndNotifyRevokedAtIsNull(LocalTime.of(8, 0)))
				.extracting(User::getId)
				.doesNotContain(revoked.getId());
		mvc.perform(authed(get("/api/me"), me)).andExpect(jsonPath("$.notifyAgreed").value(false));

		// 다시 켜기: 동의 창을 다시 거친 것으로 보고 철회 기록을 지운다.
		mvc.perform(putSetting(me, "{\"enabled\":true,\"notifyTime\":\"09:15\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.notifyAgreed").value(true))
				.andExpect(jsonPath("$.notifyRevokedAt").doesNotExist());
		assertThat(reload(me).getNotifyRevokedAt()).isNull();
		assertThat(reload(me).getNotifyTime()).isEqualTo(LocalTime.of(9, 15));
	}

	@Test
	void 동의한_적이_없는_사용자가_끄면_철회_시각을_적지_않는다() throws Exception {
		Account me = signUp();

		mvc.perform(putSetting(me, "{\"enabled\":false}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.notifyAgreed").value(false))
				.andExpect(jsonPath("$.notifyAgreedAt").doesNotExist())
				.andExpect(jsonPath("$.notifyRevokedAt").doesNotExist());
		assertThat(reload(me).getNotifyRevokedAt()).isNull();
	}

	@Test
	void 동의_중에_시각만_바꾸면_동의_시각은_그대로다_초는_버린다() throws Exception {
		Account me = signUp();
		User user = reload(me);
		Instant earlier = FixedClockTestConfiguration.FIXED_NOW.minus(10, ChronoUnit.DAYS);
		user.enableNotification(LocalTime.of(7, 0), earlier);
		users.save(user);

		mvc.perform(putSetting(me, "{\"enabled\":true,\"notifyTime\":\"22:45:59\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.notifyTime").value("22:45:00"))
				.andExpect(jsonPath("$.notifyAgreedAt").value(earlier.toString()));
		assertThat(reload(me).getNotifyTime()).isEqualTo(LocalTime.of(22, 45));
		assertThat(reload(me).getNotifyAgreedAt()).isEqualTo(earlier);
	}

	@Test
	void 켜기인데_시각이_없거나_형식이_틀리면_400() throws Exception {
		Account me = signUp();

		mvc.perform(putSetting(me, "{\"enabled\":true}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("NOTIFY_TIME_REQUIRED"));
		mvc.perform(putSetting(me, "{\"notifyTime\":\"21:00\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		mvc.perform(putSetting(me, "{\"enabled\":true,\"notifyTime\":\"저녁\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		assertThat(reload(me).getNotifyTime()).isNull();
		assertThat(reload(me).getNotifyAgreedAt()).isNull();
	}

	// ---- DELETE /api/me ----

	@Test
	void 탈퇴하면_내_글귀_생각_질문_알림_캡처_세션이_모두_지워지고_남의_것은_남는다() throws Exception {
		Account me = signUp();
		Account other = signUp();
		Instant now = clock.instant();
		var today = KoreaTime.today(clock);

		Quote mine = quotes.save(new Quote(me.user(), null, "내 문장", null, InputType.MANUAL, today));
		Quote mineDeleted = quotes.save(new Quote(me.user(), null, "지운 문장", null, InputType.MANUAL, today));
		mineDeleted.softDelete(now);
		quotes.save(mineDeleted);
		reflections.save(new Reflection(mine, me.user(), "내 생각", 0));
		quotePrompts.save(new QuotePrompt(mine, 0, "내 질문?", "test"));
		notifications.save(new Notification(me.user(), mine, today));
		captures.save(new Capture(me.user(), CaptureStatus.SUCCEEDED, "test", 100, 1));
		// 두 번째 세션 (다른 기기)
		String secondToken = SessionTokens.newToken();
		sessions.save(new Session(me.user(), SessionTokens.hash(secondToken), now.plus(1, ChronoUnit.DAYS)));

		Quote theirs = quotes.save(new Quote(other.user(), null, "남의 문장", null, InputType.MANUAL, today));
		Reflection theirReflection = reflections.save(new Reflection(theirs, other.user(), "남의 생각", 0));
		QuotePrompt theirPrompt = quotePrompts.save(new QuotePrompt(theirs, 0, "남의 질문?", "test"));
		notifications.save(new Notification(other.user(), theirs, today));
		captures.save(new Capture(other.user(), CaptureStatus.SUCCEEDED, "test", 100, 1));

		Long myId = me.user().getId();
		assertThat(sessions.countByUserId(myId)).isEqualTo(2);

		mvc.perform(authed(delete("/api/me"), me)).andExpect(status().isNoContent());

		assertThat(users.findById(myId)).isEmpty();
		assertThat(sessions.countByUserId(myId)).isZero();
		assertThat(quotes.findById(mine.getId())).isEmpty();
		assertThat(quotes.findById(mineDeleted.getId())).isEmpty();
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(mine.getId())).isEmpty();
		assertThat(quotePrompts.findByQuoteIdAndReviewStage(mine.getId(), 0)).isEmpty();
		assertThat(notifications.findByUserIdAndSendDate(myId, today)).isEmpty();
		assertThat(captures.countByUserIdAndCreatedAtGreaterThanEqual(myId, Instant.EPOCH)).isZero();

		// 들고 있던 토큰은 모두 무효
		mvc.perform(authed(get("/api/me"), me)).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + secondToken)).andExpect(status().isUnauthorized());

		// 다른 사용자는 그대로
		Long otherId = other.user().getId();
		assertThat(users.findById(otherId)).isPresent();
		assertThat(sessions.countByUserId(otherId)).isEqualTo(1);
		assertThat(quotes.findById(theirs.getId())).isPresent();
		assertThat(reflections.findById(theirReflection.getId())).isPresent();
		assertThat(quotePrompts.findById(theirPrompt.getId())).isPresent();
		assertThat(notifications.findByUserIdAndSendDate(otherId, today)).isPresent();
		assertThat(captures.countByUserIdAndCreatedAtGreaterThanEqual(otherId, Instant.EPOCH)).isEqualTo(1);
		mvc.perform(authed(get("/api/me"), other)).andExpect(status().isOk());
	}

	@Test
	void 탈퇴한_anonKey로_다시_들어오면_새_사용자다() throws Exception {
		String anonKey = "anon-" + UUID.randomUUID();
		MvcResult first = mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.andExpect(status().isCreated())
				.andReturn();
		String token = json.readTree(first.getResponse().getContentAsString(StandardCharsets.UTF_8)).get("token").asString();
		Long oldId = users.findByAnonKey(anonKey).orElseThrow().getId();

		mvc.perform(delete("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andExpect(status().isNoContent());

		mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.newUser").value(true));
		assertThat(users.findByAnonKey(anonKey).orElseThrow().getId()).isNotEqualTo(oldId);
	}

	// ---- 만료 세션 정리 ----

	@Test
	void 만료_세션만_지우고_유효_세션은_남긴다() throws Exception {
		Instant now = FixedClockTestConfiguration.FIXED_NOW;
		User user = users.save(new User("anon-" + UUID.randomUUID()));
		Session longExpired = sessions.save(new Session(user, SessionTokens.hash(SessionTokens.newToken()), now.minus(40, ChronoUnit.DAYS)));
		Session justExpired = sessions.save(new Session(user, SessionTokens.hash(SessionTokens.newToken()), now.minusSeconds(1)));
		// 경계: expires_at == now는 인증 필터가 거절하므로(expires_at > now만 통과) 정리 대상이다.
		Session atBoundary = sessions.save(new Session(user, SessionTokens.hash(SessionTokens.newToken()), now));
		Session aliveSoon = sessions.save(new Session(user, SessionTokens.hash(SessionTokens.newToken()), now.plusSeconds(1)));
		Session alive = sessions.save(new Session(user, SessionTokens.hash(SessionTokens.newToken()), now.plus(30, ChronoUnit.DAYS)));
		// 다른 사용자의 유효 세션
		Account other = signUp();

		long deleted = cleanup.deleteExpired();

		assertThat(deleted).isGreaterThanOrEqualTo(3);
		assertThat(sessions.findById(longExpired.getId())).isEmpty();
		assertThat(sessions.findById(justExpired.getId())).isEmpty();
		assertThat(sessions.findById(atBoundary.getId())).isEmpty();
		assertThat(sessions.findById(aliveSoon.getId())).isPresent();
		assertThat(sessions.findById(alive.getId())).isPresent();
		assertThat(sessions.countByUserId(user.getId())).isEqualTo(2);
		assertThat(users.findById(user.getId())).isPresent();
		mvc.perform(authed(get("/api/me"), other)).andExpect(status().isOk());

		// 두 번째 실행은 지울 것이 없다.
		assertThat(cleanup.deleteExpired()).isZero();
	}

	@Test
	void 벌크_삭제_쿼리는_여러_사용자의_만료_세션만_한_번에_지운다() throws Exception {
		Instant now = FixedClockTestConfiguration.FIXED_NOW;
		User a = users.save(new User("anon-" + UUID.randomUUID()));
		User b = users.save(new User("anon-" + UUID.randomUUID()));
		Session aExpired = sessions.save(new Session(a, SessionTokens.hash(SessionTokens.newToken()), now.minus(1, ChronoUnit.DAYS)));
		Session aAlive = sessions.save(new Session(a, SessionTokens.hash(SessionTokens.newToken()), now.plus(1, ChronoUnit.DAYS)));
		Session bExpired = sessions.save(new Session(b, SessionTokens.hash(SessionTokens.newToken()), now));
		Session bAlive = sessions.save(new Session(b, SessionTokens.hash(SessionTokens.newToken()), now.plusSeconds(1)));
		Account other = signUp();

		// @Modifying 쿼리는 쓰기 트랜잭션이 필요하다 (리포지토리 기본은 readOnly).
		Integer deleted = tx.execute(status -> sessions.deleteAllExpired(now));

		// 다른 테스트가 남긴 만료 세션도 함께 지워지므로 하한만 본다.
		assertThat(deleted).isGreaterThanOrEqualTo(2);
		assertThat(sessions.findById(aExpired.getId())).isEmpty();
		assertThat(sessions.findById(bExpired.getId())).isEmpty();
		assertThat(sessions.findById(aAlive.getId())).isPresent();
		assertThat(sessions.findById(bAlive.getId())).isPresent();
		assertThat(sessions.countByUserId(a.getId())).isEqualTo(1);
		assertThat(sessions.countByUserId(b.getId())).isEqualTo(1);
		assertThat(users.findById(a.getId())).isPresent();
		assertThat(users.findById(b.getId())).isPresent();
		mvc.perform(authed(get("/api/me"), other)).andExpect(status().isOk());
		// 만료 세션이 더 없으면 0
		Integer second = tx.execute(status -> sessions.deleteAllExpired(now));
		assertThat(second).isZero();
	}

	@Test
	void 테스트_프로필에서는_만료_세션_정리_cron이_등록되지_않는다() {
		// application-test.properties가 app.session.cleanup-cron=-로 끈다. 등록 자체는 SessionCleanupSchedulerRegistrationTests가 본다.
		List<String> crons = scheduledTaskHolders.stream()
				.flatMap(holder -> holder.getScheduledTasks().stream())
				.map(task -> task.getTask())
				.filter(CronTask.class::isInstance)
				.map(task -> ((CronTask) task).getExpression())
				.toList();
		assertThat(crons).isEmpty();
	}

	// ---- 인증 ----

	@Test
	void 토큰_없이는_401() throws Exception {
		mvc.perform(put("/api/settings/notification").contentType(MediaType.APPLICATION_JSON)
				.content("{\"enabled\":true,\"notifyTime\":\"21:00\"}"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
		mvc.perform(delete("/api/me"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
	}

}
