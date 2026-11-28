# 독서 앱 서버 설계 v0.1

- 상태: 초안 (2026-11-23 대표와 대화로 작성. 하네스 비평 전)
- 입력: [기획 v0.2](../planning/concept.md), [모바일 시안 v0.1](../design/mockups/prototype.html), [재방문 조사](../research/r6-return-loop.md)
- 스택(대표 결정): Java 25, Spring Boot 4.1, Spring Data JPA, MySQL 9.7 LTS, AWS 서울 — `.claude/agents/backend.md`
- 표시: **(확인)** 출처로 확인 · **(가설)** 검증 전 · **⚠️** 확인 필요

## 1. 대표 결정 (2026-11-23)

- 글귀 입력: **전자책은 스크린샷, 종이책은 사진.**
- 사진·스크린샷에서 글자를 읽고(OCR), **밑줄·형광펜 친 부분을 자동으로 찾아 글귀 후보로 미리 골라 둔다.** 사용자는 확인하거나 범위만 고친다 (시안 B3 화면).

## 2. 전체 구조

```mermaid
flowchart LR
  App["미니앱 (WebView)<br>Vite + React"] -- "HTTPS / 우리 세션 토큰" --> API["API 서버<br>Spring Boot 4.1 · Java 25"]
  API --> DB[("MySQL 9.7")]
  API -- "이미지 1장" --> OCR["OCR 서비스<br>(CLOVA OCR 또는 Google Vision)"]
  API -- "곱씹기 질문 생성" --> LLM["LLM API"]
  API -- "mTLS" --> Toss["앱인토스 서버 API<br>anonKey 교환 · 스마트 발송"]
  Cron["스케줄러<br>(1분마다)"] --> API
```

- 서버 1대(가상 스레드)로 시작한다. OCR·LLM 호출은 외부 API라 서버 부하가 작다 (가설).
- 원본 이미지는 **저장하지 않는다.** 메모리에서 OCR과 표시 감지를 끝내고 버린다 (저작권·개인정보·저장 비용).

## 3. 사용자 식별: 로그인 없이 anonKey

토스 로그인은 사업자 등록이 먼저 필요하다 (확인: https://toss.im/apps-in-toss/blog/business-registration-deferral-guide). 그래서 **anonKey로 시작한다.**

| 사실 | 출처 |
| --- | --- |
| `getAnonymousKey()`는 로그인·사용자 동의 없이 발급. 같은 사용자는 같은 미니앱에서 항상 같은 값, 미니앱마다 다른 값 (확인) | https://toss.im/apps-in-toss/blog/toss-login-vs-anonkey |
| 클라이언트가 보낸 anonKey 문자열만으로는 "요청자가 그 사용자"임을 증명할 수 없다. 검증 API도 "발급된 키인지"만 답한다 (확인) | https://developers-apps-in-toss.toss.im/api/en/user-key |
| 안전한 방법: SDK `createAnonymousKeyAuthCode`로 일회용 코드(5분, 1회)를 받아 서버가 mTLS로 `/anon-key/exchange`에 교환 (확인) | 같은 문서, https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user |
| anonKey로 기능성 알림 발송 가능 (`x-anon-key` 헤더) (확인) | https://developers-apps-in-toss.toss.im/documentation/common/growth/smart-message |

**흐름**

```mermaid
sequenceDiagram
  participant A as 미니앱
  participant S as 우리 서버
  participant T as 앱인토스 API
  A->>A: createAnonymousKeyAuthCode()
  A->>S: POST /api/session {authCode}
  S->>T: POST /anon-key/exchange (mTLS)
  T-->>S: anonKey
  S->>S: users에서 찾거나 만들기
  S-->>A: 세션 토큰 (우리가 발급, 만료 30일)
  A->>S: 이후 요청마다 Authorization: Bearer 토큰
```

- 세션 토큰은 서버가 만든 무작위 값을 DB에 해시로 저장한다 (JWT 대신 단순·폐기 가능).
- ⚠️ 폰을 바꾸거나 토스를 재설치해도 anonKey가 같은지 문서에 없다. 같다면 시안 D4의 "기기를 바꾸면 문장을 잃어요" 안내가 필요 없다 → 개발 초기에 직접 확인.
- 나중에 사업자 등록 후 토스 로그인을 붙이면 `toss_user_key` 칸에 연결한다.

**구현 메모 (D-I2, 2026-11-24, `reading/server/src/main/java/com/fold8/reading/{toss,user,common}/`)**

- `TossUserClient.exchangeAnonKey(authCode)` 인터페이스. 실제 API는 `POST https://apps-in-toss-api.toss.im/api-partner/v1/apps-in-toss/users/anon-key/exchange`(mTLS, 요청 `{code}`, 응답 `{resultType, success:{anonKey}, error:{errorCode, reason}}`, `resultType != SUCCESS`면 실패. errorCode 4011 코드 무효, 4095 분당 3,000회 한도) (확인: https://developers-apps-in-toss.toss.im/api/en/user-key , 2026-11-24). **D-I24(2026-11-27)**: 실제 구현 `RealTossUserClient`를 만들었다. `app.toss.user-client=real` + `app.toss.ssl-bundle=<SSL 번들 이름>`(콘솔에서 받은 PEM 인증서·키를 `spring.ssl.bundle.pem.<이름>.keystore.certificate / private-key`로)으로 켠다. 기본은 여전히 `fake`. 번들이 비었거나 없으면 서버가 시작하지 않는다. HTTP 클라이언트는 JDK `HttpClient`(의존성 없이 SSL 번들 적용), 제한 시간 연결 3초·응답 5초. 실패 처리: 4011 → `TossAuthException` → 401; **4095(한도)·연결 실패·시간 초과 → 새 `TossUnavailableException` → `503 TOSS_UNAVAILABLE` + `Retry-After`**(설계 초안의 "모두 401"에서 바꿈 — 사용자가 코드를 다시 받아도 소용없는 상황을 가리지 않기 위해); 그 밖 → 502. 의존성 `spring-boot-starter-restclient`를 추가했다(Boot 4의 webmvc 스타터에는 `RestClient.Builder` 자동 구성이 없다). 테스트는 가짜 서버(`MockRestServiceServer`) 상대 11개 + 번들 주입 지점 4개 + 503 응답 3개. **실제 인증서·핸드셰이크는 아직 확인하지 못했다.** 대표의 연결 절차: [toss-connect.md](toss-connect.md).
- 가짜 `FakeTossUserClient` 규칙: 코드 `fake:<anonKey>#<아무 값>` → `<anonKey>`. 같은 코드는 한 번만(실제 API와 같음). 미니앱 가짜 모듈(D-I5)이 같은 규칙으로 코드를 만들면 서버와 바로 붙는다.
- `POST /api/session` → `201 {token, expiresAt, newUser}`. 토큰은 무작위 32바이트 base64url 43자. DB `sessions.token_hash`에는 SHA-256 16진수 64자만 저장하고 원문은 응답에만 담는다. 만료는 `app.session.ttl`(기본 30일). `newUser`는 온보딩(A1) 분기용.
- 사용자 찾기·만들기는 `users.anon_key` 유일 제약 충돌을 잡아 다시 조회한다(동시에 두 번 들어와도 사용자 1명). 그래서 `SessionService`는 바깥 `@Transactional`을 두지 않는다.
- 인증 필터 `BearerAuthFilter`(`OncePerRequestFilter`): `POST /api/session`, `/actuator/health`(하위 포함)만 제외하고 나머지 모든 경로에서 `Authorization: Bearer`를 검사한다. 실패는 `401 {code:"UNAUTHORIZED"}` + `WWW-Authenticate: Bearer`. 통과하면 컨트롤러가 `@CurrentUser AuthenticatedUser(id, anonKey)`로 받는다. **Spring Security를 쓰지 않았다**: 역할·OAuth·CSRF가 없고 토큰 한 종류만 보므로 필터 하나가 더 단순하고 의존성이 늘지 않는다. 토스 로그인을 붙일 때 다시 본다.
- 오류 응답 모양은 모두 `{code, message}`(`common.ApiError`). 인증 코드 무효 `401 INVALID_AUTH_CODE`, 요청 형식 오류 `400 BAD_REQUEST`, 토스가 이상한 값을 주면 `502 UPSTREAM_ERROR`, 토스에 닿지 못하거나 한도 초과면 `503 TOSS_UNAVAILABLE`(+`Retry-After`, D-I24).
- `GET /api/me`를 설계표에 추가했다(5절). 인증이 붙었는지 확인하는 가장 작은 API이고 D4 설정 화면의 상태(알림 시각·동의·온보딩 여부)도 준다. anonKey는 응답에 내보내지 않는다.
- ⚠️ **anonKey 길이: 확인 못함.** user-key API 문서, SDK `User.getAnonymousKey`/`createAnonymousKeyAuthCode` 문서, 블로그(toss-login-vs-anonkey) 모두 "문자열"이라고만 하고 형식·길이·예시 값이 없다 (2026-11-24 확인). `users.anon_key VARCHAR(255)`는 그대로 두고, 서버가 255자를 넘는 값을 받으면 길이만 로그에 남기고 502로 거절한다(`SessionService.ANON_KEY_MAX_LENGTH`). 실제 교환을 처음 성공한 날 길이를 보고 필요하면 V2 마이그레이션으로 늘린다. V2는 지금 만들지 않았다(근거 없는 변경을 피함).
- **만료 세션 정리 (D-I4a, 2026-11-24, `user.SessionCleanupScheduler`)**: `@Scheduled(cron = "${app.session.cleanup-cron}", zone = "Asia/Seoul")`, 기본 `0 30 4 * * *`(매일 새벽 4:30 KST)에 `SessionRepository.deleteAllExpired(now)`로 지운다. 경계는 인증 필터(`expires_at > now`만 통과)와 맞춰 `expires_at <= now`를 만료로 본다 (처음 만든 `deleteByExpiresAtBefore`는 `<`라 `== now`인 행이 남아 이름을 바꿨다). **D-I4c(2026-11-25)**: 파생 메서드 `deleteByExpiresAtLessThanEqual`은 행을 전부 읽어 하나씩 지우므로(세션 N개 = SELECT 1 + DELETE N) `@Modifying(clearAutomatically, flushAutomatically) @Query("delete from Session s where s.expiresAt <= :now")` 벌크 삭제 한 문장으로 바꿨다. 네이티브 SQL 대안은 JPQL로 충분해 고르지 않았다. **테스트 프로필**: `build.gradle.kts`의 Test 작업이 `spring.profiles.active=test`를 켜고 `src/test/resources/application-test.properties`가 `app.session.cleanup-cron=-`로 스케줄러 등록을 끈다(테스트 중 cron이 끼어들지 않게). 클래스마다 `@ActiveProfiles`를 붙이는 안은 새 테스트에서 빠뜨리기 쉬워 Gradle에서 한 번에 걸었다. cron 등록 여부는 `SessionCleanupSchedulerRegistrationTests`가 cron을 켠 별도 컨텍스트에서 확인한다. **D-I4d(2026-11-25)**: 이 컨텍스트가 운영 cron(04:30 KST)을 켠 채 JVM 종료까지 캐시에 남아, 04:30에 걸린 테스트 실행이 공유 DB의 만료 세션을 지워 다른 테스트를 간헐 실패시킬 수 있었다. 두 겹으로 막았다 — `@DirtiesContext(AFTER_CLASS)`로 클래스가 끝나면 컨텍스트를 닫고, cron은 운영값 대신 테스트 전용 `0 0 0 29 2 *`(윤년 2/29 자정, 테스트 중 실행 불가)를 쓰며 다음 실행이 2/29 00:00임을 테스트로 단언한다. 운영 기본값 04:30은 `application.properties`가 책임지므로 테스트가 그 값을 다시 적지 않는다. 한 가지만 쓰는 안은 버렸다: `@DirtiesContext`만 쓰면 컨텍스트가 살아 있는 몇 초 동안의 겹침이 남고, 미래 cron만 쓰면 컨텍스트가 JVM 종료까지 남아 캐시 자리를 차지한다. 시각은 `Clock` 빈에서 읽어 테스트는 `Clock.fixed`로 경계를 검증한다. `@EnableScheduling`은 `common.SchedulingConfiguration`에 있다. 만료 세션은 필터가 이미 거절하므로 이 작업은 저장 공간 정리이고 늦게 돌아도 보안 영향은 없다. 서버 1대 전제라 잠금은 없고, 2대가 돼도 두 번 돌면 뒤는 지울 것이 없을 뿐이다. 분산 잠금(ShedLock 등) 의존성은 그래서 넣지 않았다.
- **탈퇴 (D-I4a, `DELETE /api/me` → 204, `user.UserSettingsService.deleteAccount`)**: `users` 행 하나를 지우고 나머지는 V1 스키마의 `ON DELETE CASCADE`에 맡긴다(세션·글귀(soft delete된 것 포함)·생각·질문 캐시·알림 기록·캡처 기록). 서비스에서 테이블별로 지우는 대안은 테이블이 늘 때마다 빠뜨릴 수 있어 고르지 않았다. 책(`books`)은 공유 캐시라 남는다. 복구는 없다. 들고 있던 토큰은 세션이 함께 지워져 바로 401이 되고, 같은 anonKey로 다시 들어오면 새 사용자(`newUser: true`)다. 로그에는 사용자 id만 남기고 anonKey는 남기지 않는다.

### 3.1 알림 동의 철회를 어떻게 적을까 (D-I1 후속, 추천 포함)

기능성 알림은 사용자가 동의 창에서 `newAgreement`를 눌렀을 때만 보낼 수 있고, 나중에 끄면(`agreementRejected` 또는 D4에서 알림 끔) 더 보내면 안 된다. 지금 `users`에는 `notify_time`(null이면 끔)과 `notify_agreed_at`만 있어서 "동의했다가 철회했다"를 구분하지 못한다. 선택지:

| 안 | 방법 | 장점 | 단점 |
| --- | --- | --- | --- |
| A. 컬럼 추가 | `users.notify_revoked_at DATETIME(6) NULL`. 동의하면 `agreed_at` 갱신·`revoked_at` null, 철회하면 `revoked_at` 기록. 발송 조건은 `notify_time = 지금 AND agreed_at IS NOT NULL AND revoked_at IS NULL` | 단순, 조회 1회, 마지막 동의·철회 시각이 남아 분쟁 때 근거가 됨 | 이력이 마지막 1회만 남음 |
| B. `notify_time`을 null로 두는 것으로 끝 (지금 구조) | 철회 = 알림 끔 | 컬럼 추가 없음 | 철회 시각이 안 남고, 다시 켤 때 재동의가 필요한지 판단할 수 없음 |
| C. 상태값 | `users.notify_status VARCHAR(20)` (`NONE`/`AGREED`/`REVOKED`) + 시각 | 상태가 한 눈에 보임 | A와 정보가 같은데 상태·시각이 어긋날 수 있어 두 곳을 맞춰야 함 |
| D. 이력 테이블 | `notification_consents(user_id, action, at)` 행 추가 | 모든 동의·철회 이력 보존 | MVP 범위를 넘는 구조. 발송 조회가 조인 1회 늘어남 |

**추천: A.** 1인 운영에서 가장 단순하면서 "마지막 동의·철회 시각"이라는 최소 근거는 남긴다. 이력이 필요해지면 D로 바꾸기도 쉽다(컬럼은 그대로 두고 테이블만 추가). 다시 켤 때는 동의 창을 다시 띄워 `agreed_at`을 새로 적는다. 대표 결정이 필요한 사안은 아니라고 보지만(개인정보 보관 원칙과 어긋나지 않고 저장량도 시각 1개), 대표가 B(기록 안 남김)를 원하면 그때 되돌릴 수 있다. inbox에는 올리지 않았다(열린 질문 3개 꽉 찼고, 추천안이 되돌리기 쉬움).

**구현 (D-I3, 2026-11-24, `V2__notify_revoked_and_review_count.sql`)**: A안대로 `users.notify_revoked_at DATETIME(6) NULL`을 추가했다. `User.enableNotification(시각, 동의시각)`은 철회 기록을 지우고, `User.revokeNotification(시각)`은 `notify_time`을 null로 하고 철회 시각을 적는다. 스케줄러 조회는 `findAllByNotifyTimeAndNotifyAgreedAtIsNotNullAndNotifyRevokedAtIsNull`, `GET /api/me`의 `notifyAgreed`는 "동의했고 철회하지 않음"이다.

**쓰는 쪽 (D-I4a, 2026-11-24, `PUT /api/settings/notification`, `user.UserSettingsService.updateNotification`)**: 요청 `{enabled: boolean(필수), notifyTime: "HH:mm"}`, 응답 `200 {notifyTime, notifyAgreed, notifyAgreedAt, notifyRevokedAt}`.

| 요청 | 현재 상태 | 결과 |
| --- | --- | --- |
| `enabled=true` + 시각 | 동의한 적 없음 또는 철회함 (동의 창 `newAgreement`) | `notify_time`=시각, `notify_agreed_at`=지금, `notify_revoked_at`=null |
| `enabled=true` + 시각 | 동의 중 (D4에서 시각만 변경) | `notify_time`만 바꾸고 `notify_agreed_at`은 그대로 |
| `enabled=true`, 시각 없음 | - | `400 NOTIFY_TIME_REQUIRED` |
| `enabled=false` | 동의 중 (`agreementRejected` 또는 D4에서 끔) | `notify_time`=null, `notify_revoked_at`=지금 (`notify_agreed_at`은 남겨 분쟁 근거) |
| `enabled=false` | 동의한 적 없음 (첫 동의 창에서 거절) | `notify_time`=null만. 철회할 동의가 없어 `notify_revoked_at`은 적지 않는다 |

- 시각의 초 이하는 버린다(`TIME` 칸에 시:분만, 스케줄러가 분 단위로 비교). 동의 창 결과 문자열(`newAgreement`/`agreementRejected`)을 서버가 직접 받지 않고 미니앱이 `enabled`로 바꿔 보내는 이유: 서버가 SDK 문자열에 묶이지 않고, D4의 "끄기"와 동의 창의 "거절"이 서버 입장에서는 같은 일(철회)이기 때문이다. 미니앱은 다시 켤 때 동의 창을 다시 띄워야 한다(서버는 강제하지 못한다 — 확인 못함: SDK가 "이미 동의한 사용자"에게 동의 창을 다시 띄우는지).

## 4. 데이터 모델

```mermaid
erDiagram
  users ||--o{ quotes : "저장"
  users ||--o{ reflections : "작성"
  books ||--o{ quotes : "출처"
  quotes ||--o{ reflections : "생각"
  quotes ||--o{ notifications : "발송"
  users ||--o{ sessions : "로그인"
```

| 테이블 | 주요 칸 | 메모 |
| --- | --- | --- |
| `users` | id, anon_key(유일), toss_user_key(null), notify_time(시:분, null이면 알림 끔), notify_agreed_at, **notify_revoked_at**(V2, 3.1절), onboarded_at, created_at | 이름·전화번호 등 개인정보는 받지 않는다 |
| `sessions` | id, user_id, token_hash, expires_at | |
| `books` | id, isbn13(유일, null 가능), title, author, publisher, cover_url, source(api/manual) | 책 검색 API 결과를 캐시 |
| `quotes` | id, user_id, book_id(null), text, page(null), input_type(photo/screenshot/manual/starter), review_stage(0~4), **review_count**, next_review_at, **last_reviewed_at**, created_at, deleted_at | 간격 반복 상태를 문장에 둔다. 굵은 칸은 D-I3에서 V2로 추가 (7.1절 구현 메모) |
| `reflections` | id, quote_id, user_id, body, review_stage_at_write, created_at | "N주 전의 나" 타임라인 |
| `quote_prompts` | quote_id, review_stage, question, model, created_at | AI 곱씹기 질문 캐시 |
| `notifications` | id, user_id, quote_id, send_date, sent_at, status, error | (user_id, send_date) 유일: 하루 1회 보장 |
| `captures` | id, user_id, status, provider, ocr_ms, marked_spans_count, created_at | 원본 이미지·전체 텍스트는 저장하지 않고 처리 결과의 통계만 남긴다 |
| `starter_quotes` | id, text, author, work, source_note | 저작권 만료 문장 (첫날 문제, D-R4). **D-I9가 `V3__starter_quotes.sql`로 20개 적재** — 선정 기준은 9.1절 |

**구현 메모 (D-I1, 2026-11-23, `reading/server/src/main/resources/db/migration/V1__init.sql`)**

- 모든 테이블은 `utf8mb4` / `utf8mb4_0900_ai_ci`, 기본 키는 `BIGINT AUTO_INCREMENT`. 시각은 `DATETIME(6)`에 UTC로 저장한다 (`hibernate.jdbc.time_zone=UTC`).
- 날짜 기준 칸은 `DATE`로 둔다: `quotes.next_review_at`, `notifications.send_date` (Asia/Seoul의 날짜). "내일 돌아온다"는 시각이 아니라 날짜 단위 개념이라 `DATE`가 질의도 단순하다. `users.notify_time`은 `TIME`.
- `quote_prompts`는 설계표에 없던 `id` 기본 키를 두고 `(quote_id, review_stage)`를 유일 제약으로 둔다. 이유: JPA 복합 키(`@IdClass`)보다 단순하다.
- `notifications.quote_id`는 null 허용. 이유: 글귀가 지워지면 `ON DELETE SET NULL`로 발송 기록은 남기고, 저장한 문장이 없는 사용자에게 starter 문장을 보내는 경우도 담을 수 있다.
- 외래 키 삭제 정책: 사용자를 지우면 세션·글귀·생각·알림·캡처 기록이 `ON DELETE CASCADE`로 함께 지워진다 (`DELETE /api/me` 구현을 단순하게). 글귀 → 생각·질문 캐시도 cascade. 책은 공유 캐시라 지우지 않고, 지워져도 글귀는 `book_id = NULL`로 남는다.
- 인덱스: `users.anon_key` 유일, `sessions.token_hash` 유일, `books.isbn13` 유일(null 허용), `quotes (user_id, next_review_at)`, `notifications (user_id, send_date)` 유일, `captures (user_id, created_at)`(하루 50장 제한 확인용), `users.notify_time`(1분 스케줄러 조회용).
- 열거형(`input_type`, `source`, `status`)은 MySQL `ENUM` 대신 `VARCHAR`에 이름을 저장한다. 값을 추가할 때 마이그레이션이 필요 없다. 엔티티는 `@Enumerated(STRING)` + `@JdbcTypeCode(VARCHAR)`로 `ddl-auto=validate`를 통과시킨다.
- `review_stage`는 `INT` (설계의 0~4 범위 검사는 서비스 계층에서).

## 5. API (MVP)

| 화면 | 메서드·경로 | 하는 일 |
| --- | --- | --- |
| 진입 | `POST /api/session` | authCode → anonKey 교환 → 세션 토큰 (`201 {token, expiresAt, newUser}`, 인증 불필요) |
| 진입·D4 | `GET /api/me` | 내 상태: 알림 시각, 동의·온보딩 여부, 가입일 (D-I2에서 추가. anonKey는 내보내지 않음) |
| D1 홈 | `GET /api/home` | 오늘의 문장(있으면), 최근 문장 5개, 알림 상태. D-I4b 구현: `{today, recentQuotes[], notification}` — `today`는 `GET /api/today`와 같은 값, `recentQuotes`는 새것부터 5개 `{id, text, book, reflectionCount, nextReviewAt, createdAt}`, `notification`은 `{notifyTime, notifyAgreed}`(찜하기 배너 분기) |
| A1·A2 | `GET /api/starter` | 첫 체험용 고전 문장 1개와 질문. D-I4b 구현: `{date, starter}` — `starter`는 `/api/today`의 `STARTER`와 같은 문장(같은 사용자·같은 날 결정적), 묶음이 비어 있으면 null |
| B1~B3 | `POST /api/captures` | 이미지 1장(멀티파트) → OCR + 표시 감지 → 전체 글과 **표시된 구간 후보** 반환 (6절). D-I8 구현: `multipart/form-data`의 `image` 파트 1개, 응답 `200 {captureId, text, spans[]: {text, start, end, firstWordIndex, lastWordIndex, marks[]}}` — `text`는 줄을 `\n`, 단어를 공백으로 이은 전체 글, `spans[i].text == text.substring(start, end)`, `marks`는 `HIGHLIGHT`/`UNDERLINE`. 오류: `413 IMAGE_TOO_LARGE`(10MB 또는 2,500만 픽셀 초과. 바이트 상한 문구는 설정값에서 생성, D-I30), `429 CAPTURE_LIMIT_EXCEEDED`(하루 50장), `400 IMAGE_UNREADABLE`(빈 파일·지원하지 않는 형식·깨진 파일), `400 BAD_REQUEST`(`image` 파트 없음), `415 UNSUPPORTED_MEDIA_TYPE`(멀티파트 아님), `502 UPSTREAM_ERROR`(OCR 실패). 6.4절 구현 메모 |
| B4 | `GET /api/books?query=` · `GET /api/books/recent` | 책 검색(외부 API 프록시 + 캐시), 최근 책. D-I4b 구현: 검색은 `{books[]: {id, title, author, publisher, coverUrl, source}}`(결과를 `books`에 캐시해 id를 붙임, 최대 10개), `query` 없음·공백·100자 초과는 `400 BAD_REQUEST`. 최근 책은 내 글귀가 최근에 붙은 순 5권 `{books[]: {id, title, author, publisher, coverUrl, quoteCount, lastQuoteAt}}` |
| B5 | `POST /api/quotes` | 글귀 저장 (text, bookId, page, inputType, 첫 생각 선택) → review_stage 0, 내일 돌아오게. D-I4b 구현: 요청 `{text(필수, ≤2,000자), inputType(필수), bookId 또는 book{title, author}(직접 입력), page(≥1), firstReflection(≤1,000자)}`, 응답 `201 {quote, firstReflection}`. 없는 책 id `400 BOOK_NOT_FOUND`, bookId와 book 동시 `400 BOOK_CONFLICT` |
| C1 | `GET /api/today` | 오늘 돌아올 문장 1개 (+ 몇 번째, 저장일). D-I3 구현: `{date, kind, quote, starter}`, `kind`는 `QUOTE`(돌아온 내 글귀) / `DONE`(오늘 이미 마침, `quote`는 마친 글귀) / `STARTER`(시작 묶음 문장 + 질문) / `NONE`(시작 묶음도 비어 있음). `quote.reviewCount + 1`이 "N번째로 돌아온 문장" |
| C2 | `GET /api/quotes/{id}/prompt` | 곱씹기 질문 (캐시 없으면 생성). D-I3 구현: `{quoteId, reviewStage, question, model, createdAt}` |
| C2·C3 | `POST /api/quotes/{id}/reflections` | 생각 저장(건너뛰기면 빈 값) → 다음 단계로, 다음 돌아올 날 반환. D-I3 구현: 요청 `{body}`(null·공백 = 건너뛰기, 최대 1,000자), 응답 `200 {skipped, reflection, reviewStage, reviewCount, nextReviewAt}`. 돌아올 날이 아니면(오늘 이미 마친 경우 포함) `409 QUOTE_NOT_DUE`. **예외(D-I14): 오늘 저장한 글귀(단계 0, 아직 생각 없음)에는 첫 생각 하나를 남길 수 있다** — 응답 `201`(같은 모양, `reviewStage 0`·`reviewCount 0`·`nextReviewAt`은 내일 그대로), 단계는 오르지 않는다. 두 번째 첫 생각·저장 당일 빈 값은 `409 QUOTE_NOT_DUE` (5.2절) |
| D2 | `GET /api/quotes/{id}` | 문장 + 생각 타임라인 + 다음 돌아올 날. D-I3 구현: `{quote, reflections[]}`(오래된 순). 없거나 남의 것이면 둘 다 `404 QUOTE_NOT_FOUND` |
| D2 | `PATCH` · `DELETE /api/quotes/{id}` | 고치기·삭제. D-I4b 구현: PATCH 요청 `{text(필수), bookId 또는 book, page}`를 **폼 전체로** 보낸다(null = 없음으로 바꿈), 응답 `200 QuoteSummary`, 간격 반복 상태·생각은 그대로. DELETE는 `204` soft delete(`deleted_at`), 다시 지우면 `404`. 없거나 남의 것은 둘 다 `404 QUOTE_NOT_FOUND` |
| D3 | `GET /api/books/mine` | 내 책별 문장 수. D-I4b 구현: `{books[]: {…, quoteCount, lastQuoteAt}}`(글귀 많은 순, 지운 글귀 제외) + `withoutBook`(책 없는 글귀 수) |
| A4·D4 | `PUT /api/settings/notification` | 알림 시각·동의 기록 (동의 창 결과 `newAgreement`/`agreementRejected`). D-I4a 구현: 요청 `{enabled, notifyTime}`, 응답 `{notifyTime, notifyAgreed, notifyAgreedAt, notifyRevokedAt}`, 켜기인데 시각이 없으면 `400 NOTIFY_TIME_REQUIRED` (3.1절 표) |
| D4 | `DELETE /api/me` | 내 데이터 모두 삭제. D-I4a 구현: `204`, `users` 행 삭제 + FK cascade (3절 구현 메모) |

### 5.1 구현 메모 (D-I4b, 2026-11-24, `reading/server/src/main/java/com/fold8/reading/{quote,book,home,review}/`)

- **책 검색은 `book.BookSearchClient` 인터페이스**(`search(query, limit) → List<BookSearchResult{isbn13, title, author, publisher, coverUrl}>`). 구현은 `FakeBookSearchClient`(기본, `app.book.search-client=fake`, 저작권 만료 한국 문학 8권, ISBN은 979로 시작하는 가짜 값)만 있다. 실제 구현은 D-R4에서 서비스를 정하고 키가 나오면 `real`로 붙인다. 미니앱 가짜 모듈(D-I5)이 같은 목록을 쓰면 서버와 맞물린다.
- **검색 결과를 `books`에 캐시하고 id를 붙여 돌려준다** (`BookService.search`). 그래서 글귀 저장은 `bookId`만 보낸다. 캐시 키는 ISBN13, 없으면 제목+지은이(`isbn13 IS NULL AND title = ? AND author = ?`, 콜레이션 `ai_ci`라 대소문자 무시). 동시에 같은 ISBN을 넣는 유일 제약 충돌은 잡아 먼저 들어간 것을 쓴다. 대안으로 저장 요청에 책 정보를 통째로 넣는 방법이 있었지만, "검색 → 선택 → 저장"에서 클라이언트가 책 정보를 들고 다녀야 해서 버렸다. 검색마다 `books`가 늘어나는 비용은 행 하나가 작아 MVP에서는 감수한다.
- **직접 입력 책**(`book{title, author}`, `source=MANUAL`)을 저장·수정 요청에 넣었다. 시안 B4에는 없지만 검색이 못 찾는 책(독립 출판 등)을 막아서는 안 된다고 봤다 (가설, 디자이너 확인 후보). 같은 제목+지은이의 직접 입력 책은 다시 쓴다.
- **첫 글귀를 저장하면 `users.onboarded_at`을 적는다** (`QuoteWriteService.create`). 온보딩 완료의 정의가 설계에 없었는데, 기획의 첫 사용 흐름(A1 → A2 → A3 → B 저장)이 저장으로 끝나므로 "첫 저장"을 그 시점으로 잡았다. `GET /api/me`의 `onboarded`는 이 값이다. 알림 시각 설정(A4)으로 바꾸고 싶으면 `UserSettingsService` 한 곳만 옮기면 된다.
- 첫 생각(`firstReflection`)은 `review_stage_at_write=0`으로 저장하고 **단계를 올리지 않는다**(저장 다음 날이 첫 곱씹기). 그래서 `GET /api/quotes/{id}/prompt`의 이전 생각에 첫 생각이 들어가고, 홈 목록의 `reflectionCount`에도 세어진다.
- **PATCH는 폼 전체 교체**다 (`QuoteUpdateRequest`: `text` 필수, `page`·`bookId` null이면 없음). JSON에서 "안 보냄"과 "null"을 구분하려면 `JsonNullable` 같은 의존성이 필요해서(새 의존성 금지 원칙), 수정 화면이 세 칸을 그대로 보내는 쪽으로 단순하게 정했다. `inputType`은 고칠 수 없다.
- 삭제는 soft delete(`deleted_at`). 생각·질문 캐시 행은 남지만 모든 조회가 `deleted_at IS NULL`을 걸므로 보이지 않고, 탈퇴 때 cascade로 함께 지워진다. 하드 삭제·복구(되살리기)는 MVP 밖.
- 홈의 "생각 N개"는 글귀 5개의 id로 `group by` 1회(`QuoteRepository.countReflectionsByQuoteIds`). 글귀마다 세는 N+1을 피했다. 책별 글귀 수(`BookRepository.findAllUsageByUser`/`findRecentUsageByUser`)는 JPQL 생성자 표현식 `BookUsage`로 바로 만들고, 집계 정렬은 Pageable `Sort`가 아니라 **쿼리의 `order by`에 직접** 썼다(Spring Data가 집계 별칭에 루트 별칭을 붙여 깨질 수 있음). 상한은 `Limit`.
- **입력 검증 오류의 상태 코드 규칙 (완료 조건 "400인지 500인지")**: 클라이언트가 고칠 수 있는 입력 문제는 **전부 400**이다. (a) 형식 오류 — `@Valid` 본문 검증 실패, 읽을 수 없는 JSON·모르는 enum 값, 쿼리 파라미터 누락(`MissingServletRequestParameterException`)·검증 실패(`HandlerMethodValidationException`), 경로 변수·파라미터 타입 불일치(`MethodArgumentTypeMismatchException`, 예 `/api/quotes/abc`) — 는 `400 BAD_REQUEST` 한 코드. (b) 형식은 맞지만 뜻이 안 맞는 입력 — 없는 책 id `BOOK_NOT_FOUND`, bookId와 book 동시 `BOOK_CONFLICT`, 알림 켜기인데 시각 없음 `NOTIFY_TIME_REQUIRED` — 는 `400` + 세부 코드(`ApiException.badRequest`). (c) 다른 사용자 자원은 존재 여부를 흘리지 않도록 `404 QUOTE_NOT_FOUND`. (d) **500은 서버 데이터·설정이 깨진 경우만**(7.1절 구현 메모의 `IllegalArgumentException` 규칙 유지). 뒤의 세 예외 클래스는 이번에 `ApiExceptionHandler`에 추가했다 — 전에는 Spring 기본 처리로 400이지만 본문이 비어 있어 `{code, message}` 모양이 깨졌다. 테스트: `QuoteWriteApiTests.형식_오류는_400_BAD_REQUEST_이고_저장되지_않는다`(9가지), `BookApiTests.검색어가_없거나_공백이거나_너무_길면_400`.
- 상한 값(가설): 글귀 2,000자(책 한 쪽 남짓), 검색어 100자, 검색 결과 10개, 최근 책 5권, 홈 최근 문장 5개. 모두 상수로 두었다.
- **나중**: 책별 글귀 목록(`GET /api/books/{id}/quotes`)은 시안 D3가 책을 누르면 어디로 가는지 정해지지 않아 만들지 않았다(D-I5에서 필요하면 추가). 글귀 전체 목록·검색, 삭제 복구도 MVP 밖.

### 5.2 저장 당일 첫 생각 (D-I14, 2026-11-26, `reflection/ReflectionService`)

- **왜**: 시안 B5는 글귀를 저장한 뒤 "저장 완료" 화면에서 첫 생각을 받는다. 미니앱(D-I5c)은 B4에서 `POST /api/quotes`로 먼저 저장하고 B5에서 `POST /api/quotes/{id}/reflections`로 첫 생각을 보내는데, 서버는 "돌아온 날에만"(7.1절) 규칙으로 저장 당일을 `409 QUOTE_NOT_DUE`로 막아 흐름이 깨졌다.
- **규칙**: `POST /api/quotes/{id}/reflections`는 글귀가 아직 돌아올 날이 아니어도, **오늘 저장한 글귀이고 생각이 하나도 없으면** 본문을 `review_stage_at_write=0`으로 저장하고 `201`로 답한다. 간격 반복 상태(`review_stage`, `review_count`, `next_review_at`, `last_reviewed_at`)는 건드리지 않아 내일 첫 곱씹기가 그대로 온다 — `POST /api/quotes`의 `firstReflection`과 결과가 같다(5.1절 "단계를 올리지 않는다"). 이후 1단계부터의 간격(3·7·21·60일)도 그대로다(테스트 `ReviewApiTests.첫_생각을_남긴_뒤에도_이후_단계_간격은_그대로다`).
- **"오늘 저장"의 판정**은 `created_at`이 아니라 간격 반복 상태로 한다: `review_stage = 0`, `review_count = 0`, `next_review_at = 오늘 + intervalDays(0)`. `created_at`은 JPA `@PrePersist`가 실제 시각으로 찍어 테스트의 고정 `Clock`과 어긋나고, 저장 뒤 자정을 넘기면 어차피 "돌아온 날"이 되어 일반 규칙으로 넘어가므로 상태 판정이 더 단순하다(대안: `created_at`을 `Clock`에서 받도록 엔티티를 고치는 것 — 다른 엔티티까지 손대야 해서 버렸다).
- **한 번만**: 첫 생각이 이미 있으면(저장 때 `firstReflection`으로 보냈거나 B5에서 방금 남겼으면) `409 QUOTE_NOT_DUE`. 저장 당일의 빈 값(건너뛰기)도 `409` — 건너뛰기는 "오늘 곱씹기를 마쳤다"는 뜻이라 돌아온 날에만 있다. 새 오류 코드를 만들지 않고 `QUOTE_NOT_DUE` 하나로 둔 이유: 클라이언트가 분기할 일이 없고(글귀는 이미 저장돼 있어 실패해도 홈으로 간다, `reading/web/src/screens/CaptureDoneScreen.tsx`), 메시지에 돌아올 날을 넣어 사람이 읽으면 충분하다.
- **201 vs 200**: 같은 경로가 상태에 따라 두 성공 코드를 쓴다. 곱씹기(200)는 "오늘 몫을 마쳤다"는 상태 변화이고 첫 생각(201)은 행 하나가 생긴 것뿐이라 구분했다. 미니앱 클라이언트는 `res.ok`만 보므로 영향이 없다(`reading/web/src/api/client.ts`). 응답 본문 모양은 같다.

## 6. 글자 읽기와 밑줄 자동 찾기

### 6.1 처리 순서

```mermaid
flowchart TB
  I["이미지 1장<br>(사진 또는 스크린샷)"] --> P["전처리<br>회전 보정 · 장축 2,000px로 축소"]
  P --> O["OCR<br>단어마다 글자 + 위치(좌표)"]
  P --> M["표시 감지 (JDK java.awt.image)<br>① 형광펜·하이라이트: 색 영역<br>② 밑줄: 가늘고 긴 가로선"]
  O --> J["겹침 판정<br>단어 상자와 표시가 겹치면 '표시된 단어'"]
  M --> J
  J --> G["구간 묶기<br>읽는 순서로 이어진 표시 단어를 한 구간으로"]
  G --> R["응답: 전체 글 + 구간 후보<br>(시안 B3에서 미리 선택된 상태)"]
```

### 6.2 표시 감지 방법 (가설, 시험으로 확정)

| 표시 | 전자책 스크린샷 | 종이책 사진 | 방법 |
| --- | --- | --- | --- |
| 하이라이트(형광펜) | 앱이 칠한 색 배경. 색이 고르고 경계가 또렷하다 | 형광펜. 번짐·그림자·조명 때문에 색이 흔들린다 | HSV 색공간에서 채도가 높은 영역을 찾는다. 종이 바탕(채도 낮음)과 검은 글자(명도 낮음)는 빠진다 |
| 밑줄 | 앱이 그린 색 선 | 펜·연필 선. 기울고 끊기고 글자에 닿는다 | 밝기 이진화 → 세로 잉크 길이가 선 두께 상한 이하인 "가는" 픽셀만 남김(글자 몸통 제거) → 행마다 작은 끊김 메우고(닫기) 짧은 줄 지우기(열기) → 가로선만 남김. 단어 상자 바로 아래(글자 높이의 0~50%)에 있고 단어 폭의 60% 이상을 덮으면 밑줄로 본다(겹침은 D-I7c) |
| 둘 다 없음 | | | 후보 없이 전체 글을 보여 주고 사용자가 고른다 (지금 시안 그대로) |

- 판정 기준 숫자(겹침 50%, 덮음 60% 등)는 대표의 실제 책 사진·스크린샷으로 시험해서 정한다 (8절).

**구현 메모 — 형광 감지 (D-I7a, 2026-11-28, `reading/server/src/main/java/com/fold8/reading/capture/detect/`)**

- **OpenCV 바인딩을 쓰지 않고 JDK 내장 `java.awt.image`로 구현했다.** 이 조각이 필요한 연산은 픽셀별 HSV 계산 + 4방향 연결 성분 + 사각형 합치기뿐이라 순수 Java 약 150줄로 끝난다. 두 바인딩을 2026-11-28 Maven Central에서 확인한 결과(둘 다 **컨테이너에서 실제로 돌려 보지는 않았다**):
  - OpenPNP `org.openpnp:opencv` — 최신 4.9.0-0(2023-12-28), 그 뒤 약 3년 릴리스 없음. 단일 jar **109.6MB**(모든 플랫폼 네이티브 내장, README가 Linux ARM64 지원을 밝힘). 네이티브를 임시 폴더에 풀어서 로드한다. https://repo1.maven.org/maven2/org/openpnp/opencv/ , https://github.com/openpnp/opencv
  - JavaCV `org.bytedeco:opencv` — 최신 4.14.0-1.5.14(2026-08-07). 본체 2.0MB + `linux-arm64` 네이티브 **28.4MB** + 필수 의존 `openblas`(별도 네이티브) + `javacpp`. 플랫폼 분류자를 빌드에 지정해야 한다. https://repo1.maven.org/maven2/org/bytedeco/opencv/4.14.0-1.5.14/
  - 버린 이유: 수십~백 MB 네이티브 의존과 ARM64 로딩 실패 가능성을 지는 대가로 얻는 것이 이 단계에는 없다. 컨테이너 이미지 크기·기동 시간·네이티브 크래시 위험이 모두 줄어든다. 밑줄 감지(D-I7b)도 같은 방식으로 구현했다(아래 메모). **원근 보정·기울기 보정 같은 전처리가 필요해지면** 그때 JavaCV `linux-arm64`를 1순위로 다시 본다(활발히 유지되고 플랫폼별 jar가 작다).
- `HighlightDetector.detect(byte[])` → `List<PixelRect>`(위→아래, 왼→오른 순). 규칙: 픽셀의 HSV `S ≥ 0.35`이고 `V ≥ 0.45`면 "색 있는 밝은 픽셀" → 4방향 연결 성분 → 사각형을 `mergeGap`(기본 8px) 넓혀 맞닿는 것끼리 합침(글자가 형광 띠를 위아래로 가르는 경우) → 픽셀 수 100 미만 또는 폭·높이 중 작은 쪽이 6px 미만이면 버림(JPEG 잡티·글자 테두리 링잉). 숫자는 모두 `HighlightDetector.Options`로 바꿀 수 있고, 기본값은 합성 이미지 기준 **가설**이다: 연한 갈색 종이(wheat `#F5DEB3`, S≈0.27)는 빠지고 전자책 노랑(`#FFEB3B`, S≈0.77)·연분홍(`#FF80AB`, S≈0.50)은 잡힌다. 한계(추정): S<0.35인 파스텔 하이라이트(예: `#FFF59D` S≈0.38 경계)는 놓칠 수 있고, 어두운 크라프트지(S≥0.35)는 오탐한다 → 8절 실물 시험에서 조정.
- 좌표는 입력 픽셀 좌표 그대로다. 6.1절의 "장축 2,000px 축소"는 D-I8(`POST /api/captures`)에서 하고 감지기는 받은 이미지를 그대로 본다.
- **디스크에 쓰지 않는다.** JDK `ImageIO.read(InputStream)`는 기본으로 임시 폴더에 캐시 파일(`imageio*.tmp`)을 만들므로 `MemoryCacheImageInputStream`으로 직접 디코딩한다(`ImageBytes`). 테스트가 임시 폴더에 새 캐시 파일이 생기지 않음을 확인한다.
- 테스트 도우미 `src/test/.../capture/detect/SyntheticPage`: 바탕색 → 형광 사각형 → 밑줄 → 검은 단어 상자 순으로 그린 합성 페이지를 PNG·JPEG 바이트로 돌려준다(역시 메모리만). 글자는 꽉 찬 상자(기본) 또는 글자 칸마다 세로 획 1개·가로 획 2개(`strokeText()`, D-I7b)로 그린다. D-I7c도 이 도우미를 쓰면 된다.

**구현 메모 — 밑줄 감지 (D-I7b, 2026-11-28, 같은 패키지 `UnderlineDetector`)**

- 역시 `java.awt.image`만 쓴다(OpenCV 안 씀). 위 표의 "긴 가로 커널 모폴로지 열기"를 그대로 하면 합성 페이지의 꽉 찬 글자 상자(18px 높이, 40~90px 폭)도 긴 가로 줄로 살아남으므로, **열기 전에 "가늘다"를 먼저 거른다**: 열(column)마다 세로로 이어진 잉크 길이를 재서 `maxThickness`(기본 8px) 이하인 픽셀만 남긴다. 성분(연결 덩어리)의 높이가 아니라 픽셀별 세로 길이로 보는 이유는 손 밑줄이 기울면 성분 높이가 두께보다 커지기 때문(400px에 6px 내려가는 선도 한 사각형으로 잡힘, 테스트로 고정).
- 순서: 잉크 마스크(sRGB Rec.709 밝기 ≤ `maxLuminance` 0.55 — 검정·빨강 `#E53935`(≈0.37)·파랑 `#1E88E5`(≈0.47)는 잉크, 흰·wheat 종이(≈0.87)·노랑 `#FFEB3B`(≈0.89)·연분홍 `#FF80AB`(≈0.62)는 아님) → 가는 픽셀 → 행마다 `closeGap`(기본 3px) 이하 끊김 메움(글자 꼬리·세로 획이 밑줄을 가로지르는 자리) → 행마다 `minLength`(기본 40px) 미만 줄 지움(글자의 가로 획, 하이픈) → 4방향 연결 성분 → `List<PixelRect>`(위→아래, 왼→오른). 숫자는 모두 `UnderlineDetector.Options`로 바꿀 수 있고 기본값은 합성 이미지 기준 **가설**(장축 2,000px에서 펜 선 2~6px, 글자 한 자 폭 20~40px 가정).
- 한계(추정): ① 10px 넘는 굵은 마커 밑줄은 놓친다(`maxThickness` 조정). ② 글자 몸통에 긴 구간이 닿은 선(예: 글자 바닥선에 겹친 밑줄)은 그 구간이 "두껍다"로 빠져 끊긴다 — 실제 글자는 꼬리 몇 점만 닿으므로 `closeGap`이 잇는다는 가정. ③ 페이지 구분선·표 테두리 같은 긴 가로선도 잡힌다 — "어느 단어의 밑줄인지"는 D-I7c가 단어 상자와 겹쳐 정한다. ④ `closeGap`은 글자 획 사이 간격보다 작아야 한다(크면 점선처럼 늘어선 글자 바닥 획이 밑줄로 이어진다). ⑤ 연필 선처럼 밝기 0.55를 넘는 연한 선은 놓친다 → 8절 실물 시험에서 조정.
- 색 밑줄(빨강 등)은 채도가 높아 `HighlightDetector`의 색 마스크에도 걸리지만 3px로 가늘어 `minThickness`(6px)에서 빠진다(종합 테스트로 고정). 연결 성분 코드는 `ConnectedComponents`로 뽑아 두 감지기가 함께 쓴다.
- **급경사 한계(수치)**: 행별 열기(`minLength`) 때문에, 기울기가 `두께 ÷ minLength`(기본 3/40 ≈ 열 13개당 1px, ≈4.3°)보다 급한 밑줄은 조각이 아니라 **빈 목록**이 된다(한 행에 남는 잉크 ≈ 두께 × 길이 ÷ 내려간 픽셀 < 40px). 테스트 `MarkedWordFinderTests.급경사_밑줄은_…`가 400px에 60px 내려간 선(≈8.5°)이 사라지고 6px 내려간 선은 잡히는 것을 고정한다. 기울기 보정은 전처리 몫(D-I8 이후, 필요하면 JavaCV 재검토).

**구현 메모 — 겹침 판정 (D-I7c, 2026-11-28, 같은 패키지 `MarkedWordFinder`·`WordBox`·`MarkedWord`·`MarkType`)**

- 입력은 OCR 단어 상자 `List<WordBox(text, PixelRect)>`(읽는 순서)와 두 감지기의 `List<PixelRect>`. 출력은 표시가 하나라도 있는 단어만 `List<MarkedWord(index, word, Set<MarkType>)>`, 입력 순서 그대로. `index`는 입력 목록 기준 위치라 D-I8의 구간 묶기가 "이어진 단어"를 알아볼 수 있다. `find(byte[] image, words)`는 이미지를 **한 번만 디코딩**해 두 감지기에 `BufferedImage`로 넘긴다(디스크 미접촉은 그대로).
- **형광**: 형광 사각형들과 겹치는 넓이의 합 ÷ 단어 상자 넓이 ≥ `minHighlightCoverage`(기본 0.5, 위 표의 "겹침 50%"). 조각이 여럿이면 넓이를 더하고 1.0에서 자른다(조각끼리 겹치면 과대 계산 가능 — `HighlightDetector`가 `mergeGap`으로 합쳐 두므로 드물다고 봄, 추정).
- **밑줄**: 가로선의 세로 중심이 단어 상자 바닥 ~ 바닥 + 글자 높이 × `underlineBandRatio`(기본 0.5, "글자 높이의 0~50%") 안에 있고, 그런 가로선들의 **x 구간을 합친**(겹침은 한 번만 셈) 길이 ÷ 단어 폭 ≥ `minUnderlineCoverage`(기본 0.6, "폭 60%"). x 구간을 합치는 이유는 글자 꼬리에 끊긴 밑줄 조각 여럿을 한 밑줄로 보기 위해(완화 장치. 급경사로 통째 사라진 선은 못 구한다). 띠 아래 경계로 다음 줄 밑줄·페이지 구분선을 뺀다(종합 테스트에 글자 아래 10px 구분선 포함).
- 비교는 모두 "이상"(≥)이고 세 숫자는 `MarkedWordFinder.Options`로 바꿀 수 있다. 경계(정확히 50%·60%, 띠 양 끝)는 감지기 없이 사각형만으로 테스트했다. 버린 안: ① 단어 상자와 밑줄의 `intersects`만 보기 — 다음 줄 밑줄·구분선을 못 가름. ② 밑줄 띠를 상자 안쪽까지 넓히기 — OCR 상자가 디센더·밑줄까지 포함하는지 모르는 상태라 설계 숫자 그대로 두고 실물 시험에서 조정.
- 한계·확인 못 한 것: 같은 좌표계 가정(OCR 원본 좌표와 감지기에 넣은 축소 이미지의 비율 맞추기는 D-I8). 기울어진 밑줄 하나의 세로 중심을 단어 전체에 한 값으로 쓰므로, 띠 높이(글자 높이 50%)를 넘는 경사는 양 끝 단어가 빠질 수 있다(합성 400px·6px 경사는 통과). 실제 OCR 상자의 세로 여백(디센더 포함 여부)에 따라 `underlineBandRatio` 조정 필요(8절).
- 구간 묶기: 표시된 단어가 줄을 넘어 이어지면 하나로 묶는다. 앞뒤 문장 끝(마침표)까지 넓히는 것은 "넓혀서 고르기" 버튼으로 사용자에게 맡긴다 (가설).
- 규칙 기반 정확도가 낮으면 2단계 대안: **OCR이 읽은 줄 목록 + 이미지**를 비전 LLM에 보내 "표시된 줄 번호만" 답하게 한다. 글자는 OCR 것을 쓰므로 LLM이 문장을 지어낼 위험이 없다. 비용이 늘어서 1단계 결과를 보고 정한다.

### 6.3 OCR 서비스 후보

| 후보 | 한국어 | 단어 좌표 | 가격 | 메모 |
| --- | --- | --- | --- | --- |
| 네이버 CLOVA OCR (General) | 강함 (가설) | 있음 (`boundingPoly`) (확인) | 종량제, 단가는 콘솔 안내 ⚠️ | https://guide.ncloud-docs.com/docs/clovaocr-general . 2026-04-23부터 한국 리전은 장축 8,000px 미만 |
| Google Cloud Vision (`DOCUMENT_TEXT_DETECTION`) | 지원 (가설) | 있음 | 매달 처음 1,000장 무료, 이후 1,000장당 $1.50 (확인) | https://cloud.google.com/vision/pricing |
| AWS Textract (`DetectDocumentText`) | **지원 (확인)** — 공식 언어표 Category 3(한국어 포함). 손글씨는 영어만 | 있음 (`Geometry.BoundingBox`, 일반 지식) | 페이지당 $0.0015(월 100만 페이지까지), 무료 월 1,000페이지는 가입 후 3개월만 (확인, 미국 서부 리전 기준) | ⚠️ 서울 리전 제공 여부·단가, 이미지 보관·학습 정책, 한국어 정확도 근거는 확인 못함 → 3순위. 인프라가 AWS라 IAM만으로 붙는 점은 D-E3 참고. 근거: [r4 5절](../research/r4-quote-capture.md) (D-I10 정정, 2026-11-25. 전에는 "한국어 미지원으로 알려짐"이라 적었는데 그것은 Rekognition에만 맞다) |
| AWS Rekognition (`DetectText`) | **미지원 (확인)** — 영어·아랍어·러시아어·독일어·프랑스어·이탈리아어·포르투갈어·스페인어만 | 있음 | | 이미지당 100단어 한도라 책 페이지 용도가 안 된다. 후보 제외 |

- 비용 감 (가설): 사용자 1명이 한 달에 10장 찍으면 Google 기준 장당 $0.0015 → 1,000명이면 월 약 $15. 첫 1,000장 무료.
- ⚠️ 책 페이지 이미지를 외부 OCR에 보내는 것의 약관·저작권 검토 (D-R4).
- 고르는 기준: 대표의 실제 이미지로 두 서비스를 같은 조건에서 시험 → 한국어 정확도, 좌표 품질, 속도, 가격.

### 6.4 구현 메모

- ~~OpenCV는 Java 바인딩(JavaCV 또는 OpenPNP OpenCV)으로 서버 안에서 돌린다.~~ → **표시 감지(형광·밑줄)는 JDK 내장 `java.awt.image`로 구현했다(D-I7a·D-I7b, 2026-11-28, 6.2절 구현 메모).** 네이티브 의존이 없어 ARM(Graviton)·컨테이너 이미지 크기 걱정이 사라진다. 원근·기울기 보정이 필요해지면 JavaCV `linux-arm64`를 다시 검토한다.
- `POST /api/captures`는 동기 호출로 시작한다 (OCR 1~3초 예상, 제한 시간 10초). 느리면 작업 큐로 바꾼다.
- 업로드 크기 상한 10MB, 사용자당 하루 50장 제한 (비용 보호, 가설).

**구현 메모 — 글귀 사진 API (D-I8, 2026-11-28, `reading/server/src/main/java/com/fold8/reading/capture/`)**

- **처리 순서**(`CaptureService.capture`): 바이트 상한(`app.capture.max-image-bytes`, 10MB) → 하루 한도(`captures` 행 수, KST 0시 기준, `app.capture.daily-limit` 50) → 전처리 `ImagePreparer`(헤더만 읽어 픽셀 수 상한 `max-pixels` 2,500만 확인 → 메모리 디코딩 → 장축이 `max-long-side` 2,000px를 넘으면 비율대로 축소, 알파는 흰 바탕에 얹어 RGB) → OCR(`OcrClient`) → 표시 감지·겹침(`MarkFinder`, D-I7a·b·c 묶음) → 구간 묶기(`CaptureText`) → 통계 행 저장. **감지기와 OCR은 전처리 결과만 받는다.** 테스트 `CaptureApiTests.큰_사진은_…`이 4,000×3,000 업로드가 감지기에 2,000×1,500으로 들어가는 것을 감지기 앞 스파이(`RecordingMarkFinder`)로 확인한다.
- **좌표계 맞추기**(D-I7c 메모의 미해결 항목): OCR에도 **줄인 이미지**를 보내므로 OCR 단어 좌표와 감지기 좌표가 같은 이미지 기준이 되어 비율 변환이 필요 없다. 축소한 경우 OCR 전송 바이트는 JPEG 품질 0.9로 재인코딩한 것이고, 축소가 없으면 원본 바이트를 그대로 보낸다(손실 없음). 버린 안: 원본을 OCR에 보내고 좌표를 나누기 — OCR 요금·전송량이 커지고 CLOVA 권장 1,960px(r4 5절)도 넘기므로.
- **`OcrClient` 인터페이스**: `provider()`와 `recognize(OcrImage{bytes, mediaType, width, height}) → OcrResult{lines[]: {words[]: WordBox}}`. 구현은 `FakeOcrClient`(기본, `app.capture.ocr-client=fake`: 윤동주 「새로운 길」 네 줄을 이미지 크기에 맞춰 배치 — 미니앱이 응답 모양을 볼 수 있게)와 테스트용 `ScriptedOcrClient`(`src/test`, 결과를 미리 심고 받은 이미지를 기록). 실제 구현은 8절 시험으로 서비스를 정하고 키가 나오면 `real`로 붙인다(RestClient). OCR이 예외를 던지면 `FAILED` 통계 행을 남기고 502 — 실패한 호출도 비용이 들었으므로 하루 한도에 센다.
- **구간 묶기**: 표시된 단어의 평탄 인덱스(`MarkedWord.index`)가 연속이면 한 구간. 줄 끝 단어와 다음 줄 첫 단어도 연속이라 줄을 넘어 이어진다(설계 6.1절). 한 단어만 표시돼도 구간. 구간의 `marks`는 안의 단어 표시 합집합. 문장 끝까지 넓히는 것은 사용자 몫(시안 B3, 가설).
- **저장하지 않는 것**(9절 표): 원본·축소 이미지, OCR 전체 글, 단어 좌표. `captures`에는 `status, provider, ocr_ms, marked_spans_count`만. 테스트가 `captures` 행의 칸 집합, `information_schema`에 BLOB/BINARY 칸이 없음, `quotes.text`에 OCR 글이 없음을 확인한다.
- **디스크 미접촉**: (1) 디코딩·인코딩은 `ImageBytes`의 메모리 스트림만 쓴다(D-I7a). (2) **서블릿 멀티파트**: Spring Boot 기본값 `spring.servlet.multipart.file-size-threshold=0B`는 업로드 전체를 임시 파일로 쓴다 — 원본 이미지가 디스크에 남는 9절 위반이라 `11MB`(상한보다 크게)로 올려 메모리에만 두었다. MockMvc는 서블릿 멀티파트 파싱을 거치지 않아 못 보므로 `CaptureUploadDiskTests`가 실제 Tomcat을 띄워 **요청 처리 중**(OCR 가짜 호출 시점) 임시 폴더를 들여다본다. 사후 검사는 Tomcat이 요청 끝에 파일을 지워 늘 통과하는 가짜 검사이므로(D-I7c 반려와 같은 이유) 쓰지 않았고, 같은 검사를 기본값 `0B`로 돌리면 파일이 **실제로 보인다**는 유효성 테스트를 함께 둔다.
- **압축 폭탄**: 작은 파일이 거대한 크기를 주장하면(예: 20,000×20,000 PNG 헤더만) 디코딩 전에 `ImageReader.getWidth/getHeight`로 거른다(`413 IMAGE_TOO_LARGE`). ~~상한 5천만 픽셀은 폰 카메라 최대치(약 1,200만~5,000만)를 넘지 않게 잡은 가설.~~ → **D-I30(2026-11-29)에서 2,500만 픽셀로 내렸다.** 계산: 바이트 상한 10MB는 파일 크기만 막고, 디코딩 뒤 메모리는 픽셀 수가 정한다. JDK `ImageIO`가 만드는 `BufferedImage`는 JPEG·RGB PNG가 픽셀당 3바이트(`TYPE_3BYTE_BGR`), RGBA PNG가 4바이트, 16비트 RGBA PNG가 8바이트. 5천만 픽셀이면 150~200MB(최악 400MB), 2,500만이면 75~100MB(최악 200MB). 여기에 축소 결과(2,000×1,500×4B = 12MB)와 멀티파트 메모리 복사(10MB급 2~3개)가 더해진다. 운영 힙은 컨테이너 768MB의 75% ≈ 576MB(`infra.md`, Dockerfile `MaxRAMPercentage=75`)이고 가상 스레드라 동시 요청 수에 상한이 없으므로, 5천만에서는 요청 2건이 겹치면 힙을 넘길 수 있다. 2,500만이면 보통 사진 4~5건이 겹쳐도 버틴다. 입력 쪽 근거: 폰 기본 촬영 최대치는 24MP(iPhone 15 Pro 이후 기본 24MP = 5,712×4,284 ≈ 2,447만, 2,500만 안)이고 48·50MP 모드(약 4,800만~5,000만)는 거른다 — 그 사진은 10MB 바이트 상한에도 걸리기 쉽고(추정), 미니앱은 SDK `maxWidth` 2,000으로 줄여 올리므로(frontend-stack.md 3절) 실제 입력은 500만 픽셀 안이다. 2천만을 고르지 않은 이유: 24MP 기본 촬영을 막는다. 3천만을 고르지 않은 이유: 24MP와 48MP 사이에 흔한 출력 크기가 없어 여유만 늘고 최악 메모리가 240MB로 커진다. 16비트 PNG(픽셀당 8바이트)를 따로 막는 것은 "나중"(실물 업로드에 16비트 PNG는 거의 없다, 추정).
- **413 안내 문구**(D-I30): 바이트 상한 초과는 두 경로로 걸린다 — 서블릿 멀티파트 상한(`spring.servlet.multipart.max-file-size`, 컨트롤러 전)과 `CaptureService`의 바이트 검사. 두 문구가 모두 `CaptureProperties.imageTooLargeMessage()`("이미지는 10MB까지 올릴 수 있습니다.")에서 나오므로 설정을 바꾸면 따라간다(이전에는 공통 핸들러에 "10MB"를 손으로 적었다). 서블릿 경로 핸들러는 `common.ApiExceptionHandler`가 아니라 `capture.CaptureUploadAdvice`에 두어 공통 핸들러가 `capture` 설정에 기대지 않게 했다. 테스트 `CaptureLimitMessageTests`가 실제 Tomcat에서 상한을 1MB로 바꿔 두 경로의 문구가 "1MB"로 바뀜을 확인한다. 운영에서는 두 상한을 같은 값으로 맞춘다.
- **한계·확인 못 한 것**: EXIF 회전 보정은 안 한다(OCR과 감지기는 같은 이미지라 서로 맞지만 사용자가 보는 방향과 다를 수 있음 → 8절 실물 시험). 하루 한도 검사와 행 저장 사이는 원자적이지 않아 동시 요청이 한두 장 넘길 수 있다(서버 1대·비용 보호 목적이라 감수). 모든 상한 숫자는 가설이며 `app.capture.*`로 바꿀 수 있다. `MarkFinder`의 임계값은 D-I7 기본값 그대로(D-I29에서 실물로 조정). 응답 크기: 단어 좌표는 내보내지 않고 글과 구간만 — 시안 B3가 이미지 위에 상자를 그리지 않기 때문(필요해지면 추가).

## 7. 문장이 돌아오는 구조

### 7.1 간격 반복

| review_stage | 다음 돌아오는 간격 | 메모 |
| --- | --- | --- |
| 0 (막 저장) | 1일 | 기획 v0.2 |
| 1 | 3일 | |
| 2 | 7일 | |
| 3 | 21일 | |
| 4 이후 | 60일마다 (가설) | 기획 문서에 없음. 대표 확인 필요 |

- 오늘의 문장 고르기: `next_review_at <= 오늘`인 문장 중 가장 오래 기다린 것 1개. 없으면 `starter_quotes`에서 1개.
- 곱씹기를 남기거나 건너뛰면 stage +1, `next_review_at` 갱신. 안 열고 지나간 문장은 다음날 그대로 다시 후보.

**구현 메모 (D-I3, 2026-11-24, `reading/server/src/main/java/com/fold8/reading/{review,quote,reflection}/`)**

- 간격은 설정값이다: `app.review.interval-days=1,3,7,21`(단계 0~3), `app.review.repeat-interval-days=60`(마지막 단계 4, 대표 미확정 가설). 계산은 `review.ReviewSchedule` 한 곳에서 한다. 단계 s의 글귀는 `intervalDays(s)` 뒤에 돌아오고, 곱씹기를 마치면 `min(s+1, 4)`로 올라가 그 단계의 간격 뒤에 다시 돌아온다. 즉 저장(0) → 1일 → 곱씹기 → 1단계·3일 → 2단계·7일 → 3단계·21일 → 4단계·60일 → 4단계·60일…. **단계는 4에서 멈춘다**(DB `review_stage` 0~4 유지). 0~4 범위 밖 값은 `ReviewSchedule`이 `IllegalArgumentException`으로 거부한다(D-I1 후속 메모).
- 날짜는 전부 한국 기준이다(`common.KoreaTime`): 오늘 = `Asia/Seoul`의 날짜(UTC 15:00가 자정), "오늘 마쳤는지"는 `last_reviewed_at >= 한국 오늘 0시`. 서버 `Clock`은 UTC이고 테스트는 `Clock.fixed`로 경계를 검증한다. API 테스트(`ReviewApiTests`)도 `Clock` 빈을 `2026-11-24 12:00 KST`로 고정한 `@Primary` 빈으로 바꿔 끼워, 실행 시각이 자정을 넘어도 결과가 같다(D-I3a).
- **V2에서 `quotes`에 칸 2개를 추가했다** (설계표에 없던 것): `review_count INT`(곱씹기를 마친 횟수, 건너뛰기 포함)와 `last_reviewed_at DATETIME(6)`(마지막으로 마친 시각). 이유: 단계가 4에서 멈추므로 단계만으로는 "세 번째로 돌아온 문장"(시안 C1)을 셀 수 없고, 건너뛰기는 행을 남기지 않으므로 `reflections` 수로도 셀 수 없다. `review_count`는 기획 v0.2 8절 "곱씹기 완료율"의 분모(생각 수 ÷ 돌아온 수)이기도 하다. 대안으로 건너뛰기를 빈 `reflections` 행으로 남기는 방법이 있었지만 타임라인 조회마다 걸러야 해서 고르지 않았다.
- **하루에 한 문장**: `GET /api/today`는 오늘 이미 마친 글귀가 있으면 `DONE`을 돌려주고 다음 후보를 내보내지 않는다(기획 "하루 1분", 시안 C4 "오늘의 곱씹기를 마쳤어요"). 밀린 글귀는 하루 하나씩 소화된다. 대표가 "밀린 것은 몰아서"를 원하면 `TodayService` 한 곳만 바꾸면 된다(가설, 대표 확인 후보).
- 건너뛰기는 `reflections` 행을 만들지 않고 단계·`review_count`·`last_reviewed_at`만 바꾼다. 생각은 앞뒤 공백을 지우고 저장하며, 쓴 시점의 `review_stage_at_write`를 함께 둔다.
- 생각 쓰기는 **돌아온 날에만** 허용한다(`next_review_at <= 오늘`, 아니면 `409 QUOTE_NOT_DUE`). 오늘 마친 글귀에 두 번 쓰는 것도 같은 규칙으로 막힌다. 저장 때의 "첫 생각"은 `POST /api/quotes`(D-I4)가 직접 넣거나, **저장 당일에 한해 `POST /api/quotes/{id}/reflections`로 하나 더 받는다**(단계는 올리지 않음, `201`, 5.2절, D-I14).
- 시작 묶음 고르기: `(user_id × 31 + 날짜) mod 개수`로 결정적으로 1개(`id` 오름차순 페이징. MySQL은 `ORDER BY` 없는 `LIMIT`의 순서를 보장하지 않아 정렬을 명시했다, D-I3a). 같은 날 다시 열어도 같은 문장. 시작 문장은 사용자 소유가 아니라 생각을 저장할 수 없고 질문도 캐시하지 않는다(정해진 풀에서 즉시). `starter_quotes`가 비어 있으면(D-R4 전) `NONE`.
- 곱씹기 질문: `quote.PromptGenerator` 인터페이스(`generate(PromptRequest) → Optional<GeneratedPrompt>`, r3-ai.md 6.1절 제안을 MVP로 줄임. 요청에는 글귀·책·저자·단계·최근 생각 2개가 들어간다). 구현은 `FixedPoolPromptGenerator`(단계별 질문 5개, `(글귀 id, 단계)`로 결정적 선택, 모델 이름 `fixed-pool-v1`, 기본값 `app.prompt.generator=fixed`)와 테스트용 `FakePromptGenerator`(`fake`)만 있다. 생성기가 `empty`를 주면 정해진 풀로 폴백한다. **`LlmPromptGenerator`, `quote_prompts` 토큰 칸, `shared_prompts`는 대표가 질문 생성 방식(r3-ai.md 6.4절 a/b/c)을 정할 때까지 만들지 않는다.** 질문 문안은 서버 개발자가 임시로 쓴 것이라 출시 전 디자이너·대표 검토가 필요하다.
- 질문 캐시는 설계대로 `quote_prompts (quote_id, review_stage)` 유일. 유일 제약 충돌(같은 글귀를 동시에 두 번 열기)은 잡아서 먼저 저장된 것을 쓴다. 한계: 4단계는 60일마다 돌아와도 캐시 키가 같아 항상 같은 질문이다 — LLM을 붙일 때 키에 `review_count`를 넣을지 함께 정한다.
- 오류 응답은 `common.ApiException`(상태 + 코드)로 통일했다: `404 QUOTE_NOT_FOUND`(없는 것과 남의 것을 구분하지 않아 존재 여부를 흘리지 않음), `409 QUOTE_NOT_DUE`, `400 BAD_REQUEST`.
- **`IllegalArgumentException`은 `500`으로 나간다 — 의도한 동작이다** (D-I3a, reviewer 지적에 답). `ReviewSchedule.requireValidStage`, `ReviewProperties`, `FixedPoolPromptGenerator`가 던지는 `IllegalArgumentException`은 사용자 입력이 아니라 **DB 값(`review_stage`)이나 서버 설정(`app.review.*`)이 깨진 상황**에서만 나온다. 사용자가 고칠 수 있는 문제가 아니므로 `ApiExceptionHandler`에 핸들러를 두지 않고 Spring Boot 기본 처리(500, `server.error.include-message=never` 기본값이라 본문에 예외 메시지 없음)에 맡기며, 로그로 발견해 운영자가 고친다. 사용자 입력 검증은 전부 `@Valid`(`400 BAD_REQUEST`)와 `ApiException`으로 하고, 서비스 코드에서 입력 검증 용도로 `IllegalArgumentException`을 던지지 않는 것이 규칙이다. 500이 사용자 입력으로 나오는 경로가 발견되면 그건 버그이고, 그때 `ApiException`으로 바꾼다.
- 만료 세션 정리 스케줄러는 D-I4a에서 만들었다(3절 구현 메모). 알림 발송 스케줄러(1분 주기, 7.2절)는 아직 없다 → 알림 작업(기능성 템플릿 승인 I-4 이후)에서 만든다. `@EnableScheduling`은 켜져 있으니 `@Scheduled` 메서드만 추가하면 된다.

### 7.2 알림 발송

- 1분마다 스케줄러: `notify_time = 지금(KST 시:분)`이고 동의한 사용자 → 오늘의 문장 1개 → 스마트 발송 단건 API(`x-anon-key`, mTLS) (확인: smart-message 문서).
- `notifications`의 (user_id, send_date) 유일 제약으로 하루 1회만. 실패는 1회 재시도 후 기록.
- 알림 본문: 글귀 앞부분만 넣는 안이 추천 (inbox I-4 b, 미정).
- ⚠️ 매일 글귀 알림이 기능성 템플릿으로 승인되는지 미확인 (inbox I-4 a). 승인 전에는 테스트 발송도 안 된다 → 개발 초기에 콘솔 신청.
- 서버 1대 전제. 2대 이상이면 중복 발송 방지 잠금 추가.

## 8. 바로 할 일: 밑줄 감지 시험 (PoC)

설계에서 가장 불확실한 부분이 6.2절이다. 앱을 만들기 전에 작은 시험으로 확인한다.

1. 대표가 이미지 10장을 `reading/evidence/ocr-samples/`에 넣는다
   - 종이책 사진 5장: 펜 밑줄 2장, 형광펜 2장, 표시 없음 1장
   - 전자책 스크린샷 5장: 하이라이트 3장, 밑줄 1장, 표시 없음 1장 (가능하면 서로 다른 앱)
2. 두 OCR 서비스로 글자와 좌표를 뽑고, 6.2절의 규칙(`HighlightDetector`·`UnderlineDetector`)으로 표시를 찾는다
3. 측정: 표시 구간을 맞힌 비율, 글자 오류율, 처리 시간, 장당 비용
4. 결과로 OCR 서비스와 판정 기준을 정한다. 정확도가 낮으면 6.2절의 비전 LLM 대안을 같은 이미지로 비교한다

⚠️ 시험에는 코드 실행과 외부 API 키(과금)가 필요하다. 하네스는 지금 코드를 실행하지 않으므로, 대표가 개발 단계를 열거나 대화 세션에서 진행한다.

## 9. 개인정보·저작권

| 데이터 | 저장 | 이유·기간 |
| --- | --- | --- |
| anonKey | 저장 | 사용자 식별. 탈퇴(전체 삭제) 시 삭제 |
| 원본 이미지 | **저장 안 함** | OCR·표시 감지 후 메모리에서 버린다 |
| OCR 전체 글 | **저장 안 함** | 응답으로만 돌려주고, 사용자가 고른 글귀만 저장 |
| 고른 글귀, 생각, 책 정보 | 저장 | 서비스 본체. 사용자가 지우면 즉시 삭제, 백업에서는 보관 기간 후 삭제 (devops 문서) |
| 알림 시각, 동의 시각 | 저장 | 기능성 알림 발송 근거 |

- 글귀는 사용자 개인 보관용이다. 공유 기능(나중)을 붙일 때 저작권 범위를 다시 본다 (D-R4).

### 9.1 시작 묶음(`starter_quotes`) 선정 기준 (D-I9, 2026-11-25, `V3__starter_quotes.sql`)

시작 묶음은 사용자 글귀와 달리 **서비스가 직접 전시하는 문장**이라 저작권과 심사 기준을 둘 다 넘어야 한다. 근거는 [r4-quote-capture.md 3절](../research/r4-quote-capture.md).

| 기준 | 내용 | 이유 |
| --- | --- | --- |
| 1. 저작권 만료 | 저작자가 **1962-12-31 이전에 사망**한 한국어 원작만 (50년 규정으로 2013-01-01 이전 만료, r4 3.1절). 보호 중인 저자(백석 1996, 박목월 1978, 김수영 1968, 서정주 2000 등)는 유명해도 안 쓴다 | 저작권법 제39조. 공유마당 "만료" 표기와 위키문헌 저자 페이지로 사망 연도를 확인한다 |
| 2. 번역본 제외 | 외국 고전의 한국어 번역본은 넣지 않는다 | 번역은 2차적저작물로 번역자 사후 70년까지 따로 보호된다(제5조, r4 3.3절) |
| 3. **죽음·질병 직접 묘사 제외** | 죽음·주검·무덤·장례·임종, 병듦·병상·앓음을 **직접 묘사**한 문장은 작품이 만료됐어도 넣지 않는다. 문장 단위로 거르므로 같은 작품의 다른 문장은 들어갈 수 있다 | 앱인토스 심사가 신체·질병·죽음 등 민감 주제를 위험 신호로 보고(README "앱인토스 기초 사실"), 2026-06부터 10대에게도 미니앱이 노출된다. 첫 체험 문장은 사용자가 고른 것이 아니라 서비스가 고른 것이라 더 보수적으로 잡았다 |
| 4. 길이·표기 | 2~3문장(200자 안), 현대 맞춤법·띄어쓰기로 옮긴다. 출판사 교열본을 복사하지 않고 공개 원문(위키문헌·공유마당)에서 옮긴다 | 시안 A1 카드 크기. 교열본 복제 회피(r4 3.4절) |
| 5. 출처 기록 | `source_note`에 사망 연도 근거 URL·확인일, 원문 대조 여부(대조한 URL 또는 "원문 대조 못함")를 적는다 | 비평가·대표가 추적할 수 있게 |

- **V3 적재 결과**: 20개. 김소월 4, 한용운 4, 윤동주 6, 이상 2, 정지용 2, 이효석 2. 사망 연도는 전부 위키문헌 저자 페이지로 확인했다(2026-11-25). 문장 본문은 **6개만 위키문헌 원문 페이지와 대조**했고(님의 침묵, 별 헤는 밤 2개, 새로운 길, 길, 날개, 메밀꽃 필 무렵), 나머지 14개는 일반 지식으로 옮긴 것이라 `source_note`에 "원문 대조 못함"으로 적었다 → 10절 열린 질문.
- 기준 3으로 뺀 예: 윤동주 「서시」("죽는 날까지…", 가장 유명하지만 첫 단어가 죽음), 김소월 「초혼」, 현진건 「운수 좋은 날」(결말이 죽음), 정지용 「유리창 1」(아이의 죽음), 이효석 「메밀꽃 필 무렵」의 "죽은 듯이 고요한…" 문장. 나도향 「그믐달」은 옛 표현("계집")이 10대·일반 타겟에 맞지 않아 뺐다(추정).
- 테스트 `StarterQuoteSeedTests`가 저자 집합, 금지어(죽·주검·시체·송장·무덤·장례·임종·병들·병상·앓), 개수, 출처 표기, `/api/starter` 응답을 검사한다. 금지어 검사는 거친 장치다: 걸리면 반드시 부적합이지만 통과가 적합을 뜻하지는 않으므로 문장을 더할 때는 사람이 기준 3을 다시 본다.
- 대안으로 본 것: (가) 대표가 직접 쓴 문장을 섞기(r4 3.5절) — 저작권은 깨끗하지만 아직 문장이 없어 나중. (나) 외국 고전을 우리가 직접 번역 — 번역 품질 검수가 필요해 MVP에서 뺐다. (다) 시드를 코드(`FakeBookSearchClient.POOL`처럼)에 두기 — 운영 DB에서 문장을 고치려면 배포가 필요해 마이그레이션으로 두었다. 다음 문장 추가·수정은 `V4…` 마이그레이션으로 한다.

## 10. 열린 질문

| 질문 | 누가 |
| --- | --- |
| anonKey가 폰을 바꿔도 같은가 | 개발 초기 직접 확인 |
| anonKey의 실제 길이·형식 (문서에 없음, 3절 구현 메모) | 첫 실제 교환 때 확인 → 필요하면 V2 |
| 알림 동의 철회 기록 방식 (3.1절, 추천 A) | D-I3에서 A로 구현함(V2), D-I4a에서 쓰는 API까지 완성. 대표가 반대하면 되돌림 |
| 다시 켤 때 SDK가 동의 창을 다시 띄우는지 (3.1절. 서버는 `enabled=true`를 새 동의로 간주) | D-I5 프론트에서 SDK 동작 확인 |
| 탈퇴 시 백업에 남은 데이터의 보관 기간 (9절) | devops 문서 |
| 하루에 한 문장만 돌아오게 할지, 밀린 글귀를 몰아서 보여 줄지 (7.1절 구현 메모) | 대표. 지금은 하루 한 문장 |
| 곱씹기 질문 문안(정해진 풀 25개)의 톤·내용 | 디자이너·대표 검토 (출시 전) |
| 매일 글귀 알림의 기능성 승인 | 대표가 토스에 문의 (I-4 a) |
| OCR 서비스 선택, 표시 감지 기준 | 8절 시험 |
| 책 이미지를 외부 OCR에 보내도 되는가 (약관·저작권) | D-R4 |
| 4단계 이후 반복 간격 (60일?) | 대표. 설정값 `app.review.repeat-interval-days`(기본 60)로 두었으니 숫자만 바꾸면 된다 |
| 곱씹기 질문 LLM과 비용 | D-R3 |
| 책 검색 API 선택 (지금은 `FakeBookSearchClient`, 5.1절) | D-R4 |
| 직접 입력 책을 B4 화면에 둘지 (서버는 `book{title, author}`로 받음, 5.1절) | 디자이너·대표 |
| 온보딩 완료 시점을 "첫 글귀 저장"으로 둔 것 (5.1절) | 대표 확인 후보. 지금은 되돌리기 쉬움 |
| 시안 D3에서 책을 누르면 어디로 가는지 (책별 글귀 목록 API 필요 여부) | 디자이너 → D-I5 |
| 시작 묶음 20개 중 원문 대조 못한 14개 문장의 본문 확인 (9.1절, `source_note`에 "원문 대조 못함") | 대표·비평가가 공유마당 또는 위키문헌에서 확인 → 틀리면 `V4`로 수정 |
| 시작 묶음이 근대 시 위주라 "옛 시 앱" 첫인상을 줄 수 있음 (r4 3.5절). 대표가 직접 쓴 문장을 섞을지 | 대표 |
