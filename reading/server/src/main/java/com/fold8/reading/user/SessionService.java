package com.fold8.reading.user;

import com.fold8.reading.common.UpstreamException;
import com.fold8.reading.toss.TossUserClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;

/**
 * 세션 발급과 검증 (backend-design.md 3절).
 * <p>
 * 메서드에 @Transactional을 두지 않는다. 이유: 사용자 만들기에서 유일 제약 충돌을 잡아 다시 조회해야 하는데,
 * 바깥 트랜잭션이 있으면 그 예외가 전체를 rollback-only로 만든다. 리포지토리 호출마다 짧은 트랜잭션으로 충분하다.
 */
@Service
public class SessionService {

	private static final Logger log = LoggerFactory.getLogger(SessionService.class);

	/** users.anon_key VARCHAR(255). 토스 문서에 anonKey 길이가 없어 서버에서 방어한다 (backend-design.md 3절). */
	static final int ANON_KEY_MAX_LENGTH = 255;

	private final TossUserClient tossUserClient;

	private final UserRepository users;

	private final SessionRepository sessions;

	private final SessionProperties properties;

	private final Clock clock;

	public SessionService(TossUserClient tossUserClient, UserRepository users, SessionRepository sessions,
			SessionProperties properties, Clock clock) {
		this.tossUserClient = tossUserClient;
		this.users = users;
		this.sessions = sessions;
		this.properties = properties;
		this.clock = clock;
	}

	/** 인증 코드 → anonKey → 사용자 찾기·만들기 → 세션 토큰. 토큰 원문은 응답에만 담고 DB에는 해시만 남는다. */
	public IssuedSession issue(String authCode) {
		String anonKey = tossUserClient.exchangeAnonKey(authCode);
		if (anonKey == null || anonKey.isBlank()) {
			throw new UpstreamException("토스가 빈 anonKey를 돌려줬습니다.");
		}
		if (anonKey.length() > ANON_KEY_MAX_LENGTH) {
			// 길이는 로그에 남기고 값 자체는 남기지 않는다.
			log.error("anonKey 길이 {}가 users.anon_key 한도 {}를 넘습니다. V2 마이그레이션이 필요합니다.", anonKey.length(),
					ANON_KEY_MAX_LENGTH);
			throw new UpstreamException("anonKey가 너무 깁니다.");
		}

		FoundUser found = findOrCreate(anonKey);
		String token = SessionTokens.newToken();
		Instant now = clock.instant();
		Instant expiresAt = now.plus(properties.ttl());
		sessions.save(new Session(found.user(), SessionTokens.hash(token), expiresAt));
		return new IssuedSession(token, expiresAt, found.created(), found.user());
	}

	/** Bearer 토큰으로 사용자를 찾는다. 없거나 만료면 empty. */
	public Optional<AuthenticatedUser> authenticate(String token) {
		if (token == null || token.isBlank()) {
			return Optional.empty();
		}
		Instant now = clock.instant();
		return sessions.findActiveByTokenHash(SessionTokens.hash(token), now)
				.map(session -> new AuthenticatedUser(session.getUser().getId(), session.getUser().getAnonKey()));
	}

	private FoundUser findOrCreate(String anonKey) {
		Optional<User> existing = users.findByAnonKey(anonKey);
		if (existing.isPresent()) {
			return new FoundUser(existing.get(), false);
		}
		try {
			return new FoundUser(users.save(new User(anonKey)), true);
		}
		catch (DataIntegrityViolationException raced) {
			// 같은 사용자가 거의 동시에 두 번 들어온 경우: 먼저 만든 쪽을 쓴다.
			return users.findByAnonKey(anonKey).map(user -> new FoundUser(user, false)).orElseThrow(() -> raced);
		}
	}

	private record FoundUser(User user, boolean created) {
	}

	/** 발급 결과. {@code token}은 이 객체 밖(응답)으로만 나가고 어디에도 저장하지 않는다. */
	public record IssuedSession(String token, Instant expiresAt, boolean newUser, User user) {
	}

}
