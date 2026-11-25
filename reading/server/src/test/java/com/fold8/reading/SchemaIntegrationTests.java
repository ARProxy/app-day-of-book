package com.fold8.reading;

import com.fold8.reading.book.Book;
import com.fold8.reading.book.BookRepository;
import com.fold8.reading.book.BookSource;
import com.fold8.reading.capture.Capture;
import com.fold8.reading.capture.CaptureRepository;
import com.fold8.reading.capture.CaptureStatus;
import com.fold8.reading.notification.Notification;
import com.fold8.reading.notification.NotificationRepository;
import com.fold8.reading.notification.NotificationStatus;
import com.fold8.reading.quote.InputType;
import com.fold8.reading.quote.Quote;
import com.fold8.reading.quote.QuotePrompt;
import com.fold8.reading.quote.QuotePromptRepository;
import com.fold8.reading.quote.QuoteRepository;
import com.fold8.reading.quote.StarterQuote;
import com.fold8.reading.quote.StarterQuoteRepository;
import com.fold8.reading.reflection.Reflection;
import com.fold8.reading.reflection.ReflectionRepository;
import com.fold8.reading.user.Session;
import com.fold8.reading.user.SessionRepository;
import com.fold8.reading.user.User;
import com.fold8.reading.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Flyway V1 스키마 + JPA 엔티티 통합 테스트. 실제 MySQL 9.7에서 돈다.
 * ddl-auto=validate이므로 컨텍스트가 뜨는 것 자체가 엔티티와 스키마가 맞다는 검증이다.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class SchemaIntegrationTests {

	@Autowired
	UserRepository users;

	@Autowired
	SessionRepository sessions;

	@Autowired
	BookRepository books;

	@Autowired
	QuoteRepository quotes;

	@Autowired
	QuotePromptRepository quotePrompts;

	@Autowired
	StarterQuoteRepository starterQuotes;

	@Autowired
	ReflectionRepository reflections;

	@Autowired
	NotificationRepository notifications;

	@Autowired
	CaptureRepository captures;

	@Autowired
	TransactionTemplate tx;

	private static String newAnonKey() {
		return "anon-" + UUID.randomUUID();
	}

	@Test
	void 사용자_글귀_생각을_저장하고_조회한다() {
		User user = users.save(new User(newAnonKey()));
		Book book = books.save(new Book(null, "데미안", "헤르만 헤세", null, null, BookSource.MANUAL));
		LocalDate today = LocalDate.of(2026, 11, 23);

		Quote quote = quotes.save(new Quote(user, book, "새는 알에서 나오려고 투쟁한다.", 123, InputType.PHOTO,
				today.plusDays(1)));
		reflections.save(new Reflection(quote, user, "첫 생각", quote.getReviewStage()));

		// 다른 트랜잭션에서 다시 읽는다 (LAZY 연관은 트랜잭션 안에서 확인).
		tx.executeWithoutResult(status -> {
			Quote found = quotes.findByIdAndUserIdAndDeletedAtIsNull(quote.getId(), user.getId()).orElseThrow();
			assertThat(found.getText()).isEqualTo("새는 알에서 나오려고 투쟁한다.");
			assertThat(found.getPage()).isEqualTo(123);
			assertThat(found.getInputType()).isEqualTo(InputType.PHOTO);
			assertThat(found.getReviewStage()).isZero();
			assertThat(found.getNextReviewAt()).isEqualTo(today.plusDays(1));
			assertThat(found.getBook().getTitle()).isEqualTo("데미안");
			assertThat(found.getUser().getAnonKey()).isEqualTo(user.getAnonKey());
			assertThat(found.getCreatedAt()).isNotNull();

			List<Reflection> timeline = reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId());
			assertThat(timeline).hasSize(1);
			assertThat(timeline.getFirst().getBody()).isEqualTo("첫 생각");
			assertThat(timeline.getFirst().getReviewStageAtWrite()).isZero();
		});

		assertThat(users.findByAnonKey(user.getAnonKey())).isPresent();
		assertThat(quotes.findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(user.getId())).hasSize(1);
	}

	@Test
	void 돌아올_문장은_next_review_at이_오늘_이전인_것만_오래된_순으로() {
		User user = users.save(new User(newAnonKey()));
		LocalDate today = LocalDate.of(2026, 11, 23);
		Quote late = quotes.save(new Quote(user, null, "늦은 문장", null, InputType.MANUAL, today.minusDays(3)));
		Quote due = quotes.save(new Quote(user, null, "오늘 문장", null, InputType.MANUAL, today));
		quotes.save(new Quote(user, null, "내일 문장", null, InputType.MANUAL, today.plusDays(1)));
		Quote deleted = quotes.save(new Quote(user, null, "지운 문장", null, InputType.MANUAL, today.minusDays(5)));
		deleted.softDelete(Instant.now());
		quotes.save(deleted);

		List<Quote> dueQuotes = quotes.findDueQuotes(user.getId(), today);

		assertThat(dueQuotes).extracting(Quote::getId).containsExactly(late.getId(), due.getId());
	}

	@Test
	void 한글_이모지_긴_글귀가_utf8mb4로_그대로_저장된다() {
		User user = users.save(new User(newAnonKey()));
		String text = "책을 읽는다는 것 📚 — " + "가".repeat(5000);

		Quote saved = quotes.save(new Quote(user, null, text, null, InputType.SCREENSHOT, LocalDate.now()));

		assertThat(quotes.findById(saved.getId()).orElseThrow().getText()).isEqualTo(text);
	}

	@Test
	void anon_key는_유일하다() {
		String anonKey = newAnonKey();
		users.saveAndFlush(new User(anonKey));

		assertThatThrownBy(() -> users.saveAndFlush(new User(anonKey)))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void 알림은_사용자마다_하루_한_건만() {
		User user = users.save(new User(newAnonKey()));
		LocalDate sendDate = LocalDate.of(2026, 11, 23);
		Notification first = notifications.saveAndFlush(new Notification(user, null, sendDate));
		assertThat(first.getStatus()).isEqualTo(NotificationStatus.PENDING);
		assertThat(notifications.existsByUserIdAndSendDate(user.getId(), sendDate)).isTrue();

		assertThatThrownBy(() -> notifications.saveAndFlush(new Notification(user, null, sendDate)))
				.isInstanceOf(DataIntegrityViolationException.class);

		// 다음 날은 된다.
		notifications.saveAndFlush(new Notification(user, null, sendDate.plusDays(1)));
	}

	@Test
	void 세션_토큰_해시는_유일하고_만료를_판정한다() {
		User user = users.save(new User(newAnonKey()));
		String hash = "a".repeat(64);
		Instant expires = Instant.now().plus(30, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MICROS);
		sessions.saveAndFlush(new Session(user, hash, expires));

		Session found = sessions.findByTokenHash(hash).orElseThrow();
		assertThat(found.getExpiresAt()).isEqualTo(expires);
		assertThat(found.isExpired(Instant.now())).isFalse();
		assertThat(found.isExpired(expires)).isTrue();

		assertThatThrownBy(() -> sessions.saveAndFlush(new Session(user, hash, expires)))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void 곱씹기_질문은_글귀와_단계마다_하나() {
		User user = users.save(new User(newAnonKey()));
		Quote quote = quotes.save(new Quote(user, null, "문장", null, InputType.MANUAL, LocalDate.now()));
		quotePrompts.saveAndFlush(new QuotePrompt(quote, 0, "이 문장이 왜 마음에 남았나요?", "fake-model"));

		assertThat(quotePrompts.findByQuoteIdAndReviewStage(quote.getId(), 0)).isPresent();
		assertThatThrownBy(() -> quotePrompts.saveAndFlush(new QuotePrompt(quote, 0, "다른 질문", "fake-model")))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void 사용자를_지우면_글귀_생각_세션_알림_기록이_함께_지워진다() {
		User user = users.save(new User(newAnonKey()));
		Quote quote = quotes.save(new Quote(user, null, "문장", null, InputType.MANUAL, LocalDate.now()));
		reflections.save(new Reflection(quote, user, "생각", 0));
		sessions.save(new Session(user, "b".repeat(64), Instant.now().plus(1, ChronoUnit.DAYS)));
		notifications.save(new Notification(user, quote, LocalDate.now()));
		captures.save(new Capture(user, CaptureStatus.SUCCEEDED, "fake", 1200, 2));

		users.deleteById(user.getId());

		assertThat(quotes.findById(quote.getId())).isEmpty();
		assertThat(reflections.findAllByQuoteIdOrderByCreatedAtAsc(quote.getId())).isEmpty();
		assertThat(sessions.findByTokenHash("b".repeat(64))).isEmpty();
		assertThat(notifications.findByUserIdAndSendDate(user.getId(), LocalDate.now())).isEmpty();
		assertThat(captures.countByUserIdAndCreatedAtGreaterThanEqual(user.getId(), Instant.EPOCH)).isZero();
	}

	@Test
	void 알림_시각과_동의_시각을_저장하고_스케줄러_조회로_찾는다() {
		User user = users.save(new User(newAnonKey()));
		LocalTime at = LocalTime.of(21, 30);
		user.enableNotification(at, Instant.now());
		users.saveAndFlush(user);

		User found = users.findById(user.getId()).orElseThrow();
		assertThat(found.getNotifyTime()).isEqualTo(at);
		assertThat(found.getNotifyAgreedAt()).isNotNull();
		assertThat(found.isNotificationAgreed()).isTrue();
		assertThat(users.findAllByNotifyTimeAndNotifyAgreedAtIsNotNullAndNotifyRevokedAtIsNull(at)).extracting(User::getId)
				.contains(user.getId());

		// 철회하면(V2 notify_revoked_at) 스케줄러 조회에서 빠지고 철회 시각이 남는다.
		found.revokeNotification(Instant.now());
		users.saveAndFlush(found);
		User revoked = users.findById(user.getId()).orElseThrow();
		assertThat(revoked.getNotifyTime()).isNull();
		assertThat(revoked.getNotifyRevokedAt()).isNotNull();
		assertThat(revoked.isNotificationAgreed()).isFalse();
		assertThat(users.findAllByNotifyTimeAndNotifyAgreedAtIsNotNullAndNotifyRevokedAtIsNull(at)).extracting(User::getId)
				.doesNotContain(user.getId());

		// 다시 동의하면 철회 기록이 지워진다.
		revoked.enableNotification(at, Instant.now());
		users.saveAndFlush(revoked);
		assertThat(users.findById(user.getId()).orElseThrow().getNotifyRevokedAt()).isNull();
	}

	@Test
	void 첫_체험_문장과_책_isbn을_저장한다() {
		StarterQuote starter = starterQuotes.save(new StarterQuote("나는 생각한다, 고로 존재한다.", "데카르트", "방법서설",
				"테스트 행"));
		try {
			assertThat(starterQuotes.findById(starter.getId())).isPresent();
		} finally {
			// 단언이 실패해도 시험용 행은 지운다. V3 시드 전체를 검사하는 StarterQuoteSeedTests에 남지 않게.
			starterQuotes.deleteById(starter.getId());
		}
		assertThat(starterQuotes.findById(starter.getId())).isEmpty();

		String isbn = "978" + String.format("%010d", Math.abs(UUID.randomUUID().getLeastSignificantBits() % 10_000_000_000L));
		books.saveAndFlush(new Book(isbn, "책", null, null, null, BookSource.API));
		assertThat(books.findByIsbn13(isbn)).isPresent();
		assertThatThrownBy(() -> books.saveAndFlush(new Book(isbn, "같은 책", null, null, null, BookSource.API)))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

}
