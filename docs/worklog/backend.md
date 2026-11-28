# backend 작업 기록

## 2026-11-24 14:00 · D-I4a

- **목표**: 알림 설정 API(`PUT /api/settings/notification`), 탈퇴(`DELETE /api/me`), 만료 세션 정리 스케줄러를 만들고 테스트로 묶는다
- **한 일과 결정**: 백로그 D-I2·D-I3 후속 메모, `backend-design.md` 3·3.1·5절, 기존 user·common 코드와 테스트 2개를 먼저 읽었다. `users.notify_revoked_at`은 D-I3가 이미 V2에 넣어 둬 마이그레이션은 새로 만들지 않았다(완료 조건의 "V2 추가"는 이미 충족). 알림 설정 요청은 SDK 문자열(`newAgreement`/`agreementRejected`) 대신 `{enabled, notifyTime}`으로 받았다 — D4의 "끄기"와 동의 창 "거절"이 서버에서는 같은 일(철회)이라서. 동의 중에 시각만 바꾸면 동의 시각을 유지하고, 동의한 적 없는 사용자가 끄면 철회 시각을 적지 않도록 `User.changeNotifyTime`을 추가했다. 탈퇴는 `users` 행 하나 삭제 + V1의 FK cascade(테이블별 삭제 코드는 빠뜨릴 위험이 있어 버림). 스케줄러는 `@Scheduled(cron)` 하루 1회 KST 4:30, `Clock` 주입, `@EnableScheduling`은 `common.SchedulingConfiguration`. 분산 잠금 의존성(ShedLock)은 서버 1대 전제라 넣지 않았다. 새 의존성 없음. 테스트 시계 고정 설정을 `FixedClockTestConfiguration`으로 빼 `ReviewApiTests`와 새 `UserSettingsApiTests`가 같이 쓴다
- **문제와 해결**: 기존 `SessionRepository.deleteByExpiresAtBefore`(`<`)는 인증 필터의 통과 조건(`expires_at > now`)과 경계가 어긋나 `expires_at == now`인 행이 남는다. `deleteByExpiresAtLessThanEqual`로 바꾸고 경계 테스트를 넣었다
- **바로잡은 실수**: 테스트에 `CaptureStatus.DONE`을 썼는데 실제 값은 `SUCCEEDED`였다(컴파일 전 확인해서 고침). 401 테스트에 뜻 없는 단언 한 줄을 넣었다가 지웠다
- **확인 못 한 것**: 다시 켤 때 SDK가 "이미 동의한 사용자"에게 동의 창을 다시 띄우는지 (서버는 `enabled=true`를 새 동의로 간주). 탈퇴 후 백업에 남는 데이터의 보관 기간(devops 문서). cron 기본값 4:30 KST는 추정(트래픽이 적을 시각)
- **인계**: 검증 `server-gradle.sh test --rerun-tasks` 통과, 테스트 58개(48 + 10). 리뷰 포인트는 `UserSettingsApiTests`의 탈퇴 테스트(남의 데이터 잔존 확인)와 만료 경계(`== now`). D-I4b는 `POST /api/quotes`에서 첫 생각 저장을 직접 넣는다(7.1절)

## 2026-11-24 16:00 · D-I4b

- **목표**: 글귀 저장·고치기·삭제(`POST/PATCH/DELETE /api/quotes`), 홈(`GET /api/home`), 책 검색·최근 책·내 책(`GET /api/books…`), 시작 문장(`GET /api/starter`) API를 만들고 테스트로 묶는다
- **한 일과 결정**: 백로그 완료 조건, `backend-design.md` 5·7.1절, 시안 D1·B4·B5·D3·A1, 기존 quote·review·book 코드와 테스트 3개를 먼저 읽었다. 책 검색은 `BookSearchClient` 인터페이스 + `FakeBookSearchClient`(기본, 고전 8권)로 두고, **검색 결과를 `books`에 캐시해 id를 붙여 돌려주는** 쪽을 골랐다(저장 요청이 `bookId`만 보내면 됨 / 책 정보를 통째로 보내는 안은 클라이언트가 들고 다녀야 해서 버림). 시안에 없는 직접 입력 책(`book{title, author}`)을 추가했다(검색이 못 찾는 책 대비, 가설). PATCH는 "안 보냄"과 null 구분에 새 의존성이 필요해 **폼 전체 교체**로 단순화했다. 첫 글귀 저장 때 `onboarded_at`을 적는다(온보딩 정의가 없어서 정함). 입력 검증 상태 코드 규칙을 정해 문서화했다: 클라이언트 입력 문제는 전부 400(형식 오류 `BAD_REQUEST`, 뜻 오류는 세부 코드), 500은 서버 데이터·설정 문제만. 새 의존성 없음
- **문제와 해결**: Spring Data가 집계 별칭(`count`, `max`)에 Pageable `Sort`를 붙이면 루트 별칭을 앞에 달아 깨질 수 있어, 처음 짠 `Pageable` 정렬을 버리고 `order by`를 JPQL에 직접 쓰고 `Limit`만 넘기는 두 쿼리로 바꿨다(컴파일 전 설계 단계에서 고침). 쿼리 파라미터 누락·타입 불일치·메서드 검증 실패는 전에 본문 없는 400이었는데 `ApiExceptionHandler`에 세 예외를 추가해 `{code, message}` 모양을 맞췄다
- **바로잡은 실수**: `BookUsage.quoteCount`를 `long`(원시형)으로 썼다가 JPQL `count()`가 `Long`을 주므로 생성자 매칭이 깨질 수 있어 `Long`으로 고쳤다. 테스트에서 Jackson 3 `JsonNode.valueStream()`을 썼다가 존재 여부가 불확실해 for 반복으로 바꿨다
- **확인 못 한 것**: 글귀 2,000자·검색어 100자·검색 결과 10개·최근 책 5권 상한은 추정. 직접 입력 책을 B4 화면에 둘지, 온보딩 완료 시점을 "첫 저장"으로 둘지, 시안 D3에서 책을 누르면 어디로 가는지(책별 글귀 목록 API 필요 여부)는 디자이너·대표 확인 후보. 실제 책 검색 API는 D-R4
- **인계**: 검증 `server-gradle.sh test` 통과, 테스트 78개(58 + 20: `QuoteWriteApiTests` 9, `BookApiTests` 6, `HomeApiTests` 5). 리뷰 포인트는 남의 글귀 PATCH/DELETE 404 테스트, 400 규칙 9가지 테스트, 책 캐시의 ISBN 없는 책 중복 방지. D-I5는 `FakeBookSearchClient.POOL`과 같은 목록을 가짜 데이터로 쓰면 서버와 맞물린다. D-I4c(테스트 프로필 cron 끄기, 벌크 삭제)는 손대지 않았다

## 2026-11-25 00:00 · D-I4c

- **목표**: D-I4a 후속 정리 — 테스트 프로필에서 만료 세션 정리 cron을 끄고, 만료 세션 삭제를 `@Modifying` 벌크 삭제 쿼리로 바꾼다
- **한 일과 결정**: 백로그 D-I4c, `backend-design.md` 3절(69행), `SessionRepository`·`SessionCleanupScheduler`·`UserSettingsApiTests`, `server-gradle.sh`, `build.gradle.kts`를 먼저 읽었다. 테스트 프로필이 아직 없어서 `src/test/resources/application-test.properties`(`app.session.cleanup-cron=-`)를 만들고 **`build.gradle.kts`의 Test 작업에 `spring.profiles.active=test`를 걸었다** (클래스마다 `@ActiveProfiles`를 붙이는 안은 8개 클래스를 고쳐야 하고 새 클래스에서 빠뜨리기 쉬워 버림). 삭제는 파생 메서드 `deleteByExpiresAtLessThanEqual`(SELECT 후 행별 DELETE)을 `deleteAllExpired` — `@Modifying(clearAutomatically, flushAutomatically) @Query("delete from Session s where s.expiresAt <= :now")` 한 문장으로 바꿨다(경계 `<=`는 그대로). 기존 "cron 등록" 테스트는 테스트 프로필에서 성립하지 않아 "테스트 프로필에서는 cron이 등록되지 않는다"로 바꾸고, 등록 자체는 새 클래스 `SessionCleanupSchedulerRegistrationTests`(`@SpringBootTest(properties = "app.session.cleanup-cron=0 30 4 * * *")`, 별도 컨텍스트 1개 추가)에서 본다. 벌크 삭제가 여러 사용자의 만료 세션만 지우는 리포지토리 테스트를 추가했다(`TransactionTemplate`으로 쓰기 트랜잭션을 감쌈 — 리포지토리 기본 트랜잭션이 readOnly라서). 새 의존성 없음
- **문제와 해결**: 컴파일 1회 실패 — `assertThat(tx.execute(...))`에서 AssertJ `assertThat(IntPredicate)`/`assertThat(Predicate<T>)` 오버로드가 `TransactionTemplate.execute`의 제네릭과 겹쳐 모호. 결과를 `Integer` 변수로 받아 해결. 작업 기록을 Bash `cat >>`로 붙이려다 허용 목록에 막혀 Edit 도구로 바꿨다
- **바로잡은 실수**: 위 컴파일 오류 외 없음
- **확인 못 한 것**: 공유 DB에 다른 테스트가 남긴 만료 세션이 있어 벌크 삭제 개수는 하한(`>= 2`)만 단언한다(정확한 개수 단언은 테스트 간 격리가 필요). 새 컨텍스트 1개로 테스트 시간이 수 초 늘었다(추정, 전체 BUILD 11초)
- **인계**: 검증 `server-gradle.sh test` 통과, 테스트 80개(78 + 2: 벌크 삭제 1, cron 등록 1, 기존 1개는 "등록 안 됨"으로 교체). 리뷰 포인트는 `build.gradle.kts`의 `systemProperty`가 모든 Test 작업에 걸리는지, `@Modifying`의 `clearAutomatically`가 같은 트랜잭션 안의 다른 영속 객체에 미치는 영향(지금은 스케줄러 트랜잭션 안에서 단독 호출이라 문제 없음). D-I5 시작 전 `TERMS_DISAGREED_MEMBER` 문구는 디자이너와 정한다

## 2026-11-25 02:00 · D-I4d

- **목표**: `SessionCleanupSchedulerRegistrationTests`가 04:30 KST cron을 켠 컨텍스트를 JVM 종료까지 남기지 않게 고친다
- **한 일과 결정**: 백로그 D-I4c·D-I4d 행, `backend-design.md` 3절(69행), 테스트 클래스와 `TestcontainersConfiguration`, `server-gradle.sh`를 먼저 읽었다. 백로그가 제시한 두 안을 **둘 다** 적용했다: `@DirtiesContext(classMode = AFTER_CLASS)`로 컨텍스트를 닫고, cron은 운영값 대신 테스트 전용 `0 0 0 29 2 *`(윤년 2/29 자정)로 바꿨다. 하나만 쓰면 각각 "살아 있는 몇 초의 겹침"과 "JVM 종료까지 남는 컨텍스트"가 남아서다. 다음 실행이 2/29 00:00 KST임을 `CronExpression.next`로 단언하는 테스트 1개를 추가했다. 2월 31일처럼 영원히 안 맞는 cron은 Spring의 `next()==null` 처리에 기대는 꼴이라 피했다. 새 의존성 없음, 운영 코드·설정 변경 없음
- **문제와 해결**: 없음(컴파일·테스트 1회 통과)
- **바로잡은 실수**: 처음엔 "다음 실행이 지금부터 1일 이상 뒤"를 단언했는데, 윤년 2/28 밤에 거짓 실패하는 단언이라 "다음 실행이 2/29 00:00"으로 바꿨다
- **확인 못 한 것**: 윤년 2/29 00:00 KST에 정확히 테스트가 돌면 이론상 한 번 실행될 수 있다(4년에 1초, 삭제 대상은 만료 세션뿐이라 영향 없음으로 봄)
- **인계**: 검증 `server-gradle.sh test` 통과(BUILD SUCCESSFUL 10초), 테스트 81개(80 + 1). 결과 XML에서 등록 테스트 컨텍스트(HikariPool-5)가 종료 훅이 아니라 테스트 스레드에서 닫힌 것을 확인했다. 리뷰 포인트는 `@SpringBootTest(properties = ...)`의 상수 결합이 컴파일 타임 상수인지(`static final String` 연결이라 가능), `backend-design.md` 69행 추가 문단

## 2026-11-25 06:00 · D-I9

- **목표**: 시작 묶음(`starter_quotes`)을 마이그레이션으로 적재하고, "죽음·질병 직접 묘사 제외" 기준을 설계 문서에 남긴다. D-I10(Textract 한국어 정정, 문서만)도 곁들였다
- **한 일과 결정**: r4-quote-capture.md 1~3절, backend-design 4·7.1·9절, `TodayService`·`StarterController`와 starter를 건드리는 테스트 3개를 먼저 읽었다. **파일명은 `V3__starter_quotes.sql`** — 백로그가 적은 `V2`는 D-I3가 이미 썼다(Flyway는 같은 버전을 거부). 20개를 넣었다(김소월 4, 한용운 4, 윤동주 6, 이상 2, 정지용 2, 이효석 2). 사망 연도는 위키문헌 저자 페이지 6개로 전부 확인했고(1934~1950, 모두 1962 이전), 본문은 6개만 원문 페이지와 대조했다. 선정 기준 5개를 9.1절 표로 적었고 기준 3(죽음·질병)으로 「서시」·「초혼」·「운수 좋은 날」·「유리창 1」·메밀꽃의 "죽은 듯이" 문장을 뺐다. 시드를 코드 상수에 두는 안은 운영 중 수정에 배포가 필요해 버렸다. 테스트 `StarterQuoteSeedTests` 3개(저자 집합·출처 표기·개수, 금지어 10개, 새 사용자 `/api/starter`→STARTER). 새 의존성 없음
- **문제와 해결**: 기존 테스트 2개가 `starterQuotes.deleteAll()`로 표를 비우고, 3개가 시험용 행(데카르트·서시)을 남겨서 실행 순서에 따라 시드 검사가 깨질 수 있었다. 비우는 테스트는 `findAll` 스냅샷 → `finally`에서 내용 그대로 복원(id는 새로 붙음), 남기는 테스트는 `finally`/직후 삭제로 바꿨다. HomeApiTests의 시험용 행 「서시」("죽는 날까지")는 기준 3과 어긋나 「별 헤는 밤」 한 줄로 교체했다
- **바로잡은 실수**: 없음(컴파일·테스트 1회 통과, BUILD SUCCESSFUL 11초)
- **확인 못 한 것**: 20개 중 14개 문장의 본문은 일반 지식으로 옮겨 `source_note`에 "원문 대조 못함"으로 적었다(위키문헌 개별 시 페이지가 404이거나 인용 제한). 「날개」 "날자" 반복 횟수는 판본 차이 가능. 정지용 사망 1950은 위키문헌 표기이며 r4는 "추정"으로 둔다. 근대 시 위주 묶음이 "옛 시 앱" 인상을 줄 위험(r4 3.5절)은 대표 판단
- **인계**: 테스트 84개(81 + 3). 리뷰 포인트는 V3 문장 본문의 정확성과 기준 3 적용(금지어 검사는 거친 장치), 테스트 복원 로직이 `finally`에서 예외를 삼키지 않는지. D-I10은 6.3절 Textract/Rekognition 행을 r4 5절대로 나눠 적었다(코드 변경 없음) — PM이 백로그 상태를 바꾸면 된다. 문장 추가·수정은 `V4…`로

## 2026-11-25 10:00 · D-I12

- **목표**: `SchemaIntegrationTests`가 `starter_quotes`에 넣는 시험용 행(데카르트) 삭제를 `finally`로 옮겨, 단언이 실패해도 `StarterQuoteSeedTests`의 시드 검사에 남지 않게 한다
- **한 일과 결정**: 백로그 D-I12 행과 테스트 파일 전체를 먼저 읽었다. 이 파일에서 `starter_quotes`에 쓰는 테스트는 `첫_체험_문장과_책_isbn을_저장한다` 하나뿐이라 그 메서드만 고쳤다. `save` 직후의 `isPresent()` 단언을 `try`로 감싸고 `deleteById`를 `finally`로 옮겼다. 삭제 뒤 `isEmpty()` 단언은 `finally` 밖에 그대로 두었다(삭제가 실제로 됐는지 확인하는 단언이라 정리 코드와 섞지 않음). `@AfterEach`로 빼는 안은 다른 테스트 9개가 starter 행을 만들지 않아 과하다고 보고 버렸다. 운영 코드·설계 문서 변경 없음, 새 의존성 없음
- **문제와 해결**: 없음(컴파일·테스트 1회 통과, BUILD SUCCESSFUL 10초)
- **바로잡은 실수**: 없음
- **확인 못 한 것**: `save` 자체가 예외를 내면 행이 없으므로 정리할 것도 없다고 봤다. 같은 메서드 뒷부분의 `books` 행(무작위 ISBN)은 시드 검사 대상이 아니라 그대로 두었다
- **인계**: 검증 `server-gradle.sh test` 통과, 테스트 84개(변동 없음). 리뷰 포인트는 `finally` 안 `deleteById`가 단언 실패 예외를 가리지 않는지(삭제가 성공하면 원래 AssertionError가 그대로 전파됨). D-I9 후속 중 남은 것은 D-I11(V4 원문 대조, 대표·critic 확인 대기)

## 2026-11-26 06:00 · D-I14

- **목표**: 저장 당일 `POST /api/quotes/{id}/reflections`로 보내는 첫 생각을 409 대신 201로 받되, 이후 1·3·7·21·60일 간격은 그대로 둔다
- **한 일과 결정**: 백로그 D-I14 행, `ReflectionService`·`ReflectionController`·`Quote`·`QuoteWriteService`·`ReviewSchedule`, `ReviewApiTests`, 설계 5·7.1절, 미니앱 `client.ts`·`fakeApi.ts`의 `addFirstReflection`을 먼저 읽었다. 규칙: 돌아올 날이 아니어도 **단계 0·횟수 0·`next_review_at = 오늘 + intervalDays(0)`**(= 오늘 저장)이고 생각이 하나도 없으면 `review_stage_at_write=0`으로 행만 만들고 201, 간격 반복 상태는 안 건드림(`POST /api/quotes`의 `firstReflection`과 같은 결과). 두 번째 첫 생각·저장 당일 빈 값은 409 `QUOTE_NOT_DUE` 유지(새 코드 안 만듦 — 클라이언트가 분기할 일 없음). 서비스는 `ReflectionOutcome(firstThought, result)`를 돌려주고 컨트롤러가 201/200을 고른다(응답 본문 모양은 그대로, 필드 추가 안 함). `ReflectionRepository.existsByQuoteId` 추가. "오늘 저장" 판정에 `created_at`을 쓰지 않은 이유: `@PrePersist`가 실제 시각을 찍어 테스트 고정 `Clock`과 어긋남(엔티티를 `Clock`으로 고치는 안은 범위가 커서 버림). 새 의존성 없음
- **문제와 해결**: 기존 테스트 `아직_돌아올_날이_아닌_글귀…`가 "단계 0·내일 돌아옴" 글귀로 409를 기대해 새 규칙과 충돌 → 1단계 글귀와 "모레 돌아오는 단계 0" 글귀로 바꿔 둘 다 409를 확인한다. 고정 시계로는 날짜가 흐르지 않아 간격 테스트는 `completeReview`로 돌아올 날을 오늘로 당기며 5회 반복(횟수가 1씩 더 오르는 건 기대값을 그 뒤 값으로 잡아 흡수)
- **바로잡은 실수**: 간격 테스트 초안에 쓸모없는 자리 표시 글귀 저장과 `i==0`일 때 `lastReviewedAt=null` 분기를 넣었다가 지웠다(컴파일 전)
- **확인 못 한 것**: 같은 경로가 201/200 두 성공 코드를 쓰는 것이 리뷰어 기준에 맞는지(미니앱은 `res.ok`만 봄). 저장 당일 빈 값을 409로 두는 것은 추정(400도 가능)
- **인계**: `server-gradle.sh test` 통과(BUILD SUCCESSFUL 12초), 테스트 86개(84 + 2, `ReviewApiTests` 13). 설계 `backend-design.md` 5절 표·새 5.2절·7.1절 메모, `reading/web/src/api/client.ts` 주석 1곳 고침(코드 변경 없음). D-I5e는 `addFirstReflection`을 그대로 쓰면 된다. 리뷰 포인트: `isSavedToday`의 상태 기반 판정, 두 번째 첫 생각 409

## 2026-11-27 06:00 · D-I24

- **목표**: `TossUserClient` 실제 구현(mTLS 주입 지점, `app.toss.user-client=real`, 4011/4095/resultType 실패 처리)과 가짜 서버 테스트, 대표의 연결 절차 문서. 기본값 fake 유지, 실제 키·인증서 연결 금지
- **한 일과 결정**: 백로그 D-I24 행, `backend-design.md` 3절, `infra.md` 4절, `device-check.md` 7번, toss 패키지·`SessionService`·`ApiExceptionHandler`를 먼저 읽고 공식 문서(user-key, server-api, auth, response-format)를 2026-11-27에 다시 확인했다. `gradle dependencies`로 Boot 4 webmvc 스타터에 `RestClient.Builder` 자동 구성이 없음을 확인해 **`spring-boot-starter-restclient`를 추가**했다(Boot 관리 버전, Maven Central). HTTP 클라이언트는 JDK `HttpClient`(`ClientHttpRequestFactoryBuilder.jdk()` + `HttpClientSettings.withSslBundle`) — 의존성 없이 SSL 번들을 받는다(Apache HttpClient 5는 POST 1종에 과해 버림). 인증서는 Spring SSL Bundle(PEM, 콘솔이 PEM 두 장을 줌)로 받고 `app.toss.ssl-bundle` 이름이 비었거나 없으면 **시작 단계에서 실패**시킨다(첫 요청 실패 안은 사용자가 먼저 겪어 버림). 응답은 `exchange()`로 상태 코드와 본문을 한곳에서 해석(비즈니스 오류가 HTTP 200으로 오는 API). **설계와 달라진 점**: 4095(한도)·연결 실패·시간 초과를 401이 아니라 새 `TossUnavailableException` → `503 TOSS_UNAVAILABLE` + `Retry-After`로 분리했다(사용자가 코드를 다시 받아도 소용없는 상황을 가리지 않기 위해). 문서 `reading/tech/toss-connect.md` 신설, `backend-design.md` 61·66행, `infra.md` 4절 표, `device-check.md` 7번, `example.env` 갱신
- **문제와 해결**: 공식 "서버 API 이용하기" 페이지 주소를 처음 잘못 짚어 404(`guide/server-api/index.html`) → sitemap으로 `documentation/integration/server-api`를 찾았다. Boot 4에서 `ClientHttpRequestFactorySettings`가 `HttpClientSettings`로 바뀐 것을 javadoc으로 확인한 뒤 코드를 썼다(컴파일 전에 잡음)
- **바로잡은 실수**: 없음(컴파일·테스트 1회 통과, BUILD SUCCESSFUL 15초)
- **확인 못 한 것**: **실제 mTLS 핸드셰이크는 한 번도 해 보지 못했다**(인증서 없음). 테스트는 `MockRestServiceServer` 가짜 서버와 번들 주입 지점(빈 이름·없는 이름·있는 이름)까지. 인증서 유효 기간·샌드박스 환경 유무는 문서에 없다. `SslBundle.of(SslStoreBundle.NONE)`로 만든 빈 번들이 JDK 팩토리에서 통과한 것은 확인했지만 실제 PEM 번들 로딩은 대표가 인증서를 받은 날 확인. compose에 인증서 폴더 마운트(`certs/`, `.gitignore`)는 devops(D-E3) 몫으로 남겼다
- **인계**: `server-gradle.sh test` 통과, 테스트 104개(86 + 11 `RealTossUserClientTests` + 4 `TossClientConfigurationTests` + 3 `TossUnavailableResponseTests`). 리뷰 포인트: `RealTossUserClient.interpret`의 분기 순서(2xx+SUCCESS → 4011 → 4095 → 그 밖), 로그에 코드·anonKey 값이 안 남는지, `TossUnavailableResponseTests`가 `SessionService`에 null 의존성을 넘기는 standalone 방식이 허용되는지. 대표가 할 일은 `toss-connect.md` 2절(콘솔 개발 > mTLS 인증서 발급 → `.env` 4줄 → 실기기 7·8번)

## 2026-11-27 08:00 · D-I26

- **목표**: 토스 mTLS 인증서 파일이 git에 올라가지 않게 막고, `app.toss.user-client=real` + SSL 번들 설정으로 서버가 뜨는지·번들이 없으면 안 뜨는지 테스트로 확인한다
- **한 일과 결정**: 루트 `.gitignore`에 `reading/infra/certs/`, `*.key`, `*.crt`, `*.pem` 추가 (저장소에 이미 있는 그 확장자 파일은 Glob으로 확인, 없음). 기동 성공 테스트 `RealTossClientContextTests`는 `@SpringBootTest` 전체 컨텍스트로 띄우고, 인증서는 `TestMtlsCertificate`가 JDK `keytool`로 자가 서명 PKCS12를 만들어 Java에서 PEM(인증서 + PKCS#8 키)으로 풀어 임시 폴더에 쓴다 — 운영과 같은 `spring.ssl.bundle.pem.toss.keystore.*` 경로를 타게 하려고 PEM을 골랐다 (버린 안: BouncyCastle 의존성 추가, `sun.security.x509` 내부 API, JKS 번들 모의). 기동 실패 테스트 `RealTossClientMissingBundleTests`는 `@SpringBootTest`가 실패를 단언할 수 없어 `SpringApplicationBuilder`로 실제 앱을 띄워 번들 비움·이름 틀림 두 경우가 각각 `IllegalStateException`·`NoSuchSslBundleException`으로 멈추는지 본다. `toss-connect.md` 2.1절 4번의 "certs 패턴 미확인" 경고를 확정 문구로 바꿨다
- **문제와 해결**: `git check-ignore`가 허용 목록 밖이라 완료 조건의 명령을 직접 못 돌렸다. 규칙은 Glob 결과와 패턴 문법으로만 확인했다 — 오케스트레이터나 리뷰어가 `git check-ignore -v reading/infra/certs/x.key`를 돌려 확인해 달라
- **바로잡은 실수**: (1) `HexFormat`을 `java.security`로 import해 컴파일 실패 → `java.util`로 고침. (2) 실패 테스트가 "예외 없음"으로 2개 틀렸다. 원인은 `SpringApplicationBuilder.properties()`가 기본값(최저 우선순위)이어서 `application.properties`의 `user-client=fake`에 덮여 서버가 fake로 멀쩡히 뜬 것. 명령줄 인자(`--app.toss.user-client=real`)로 바꿔 해결
- **확인 못 한 것**: 실제 토스 서버와의 TLS 핸드셰이크(인증서 발급 뒤 실기기 확인 7·8번). 기동 실패 테스트는 매번 DB 연결·Flyway까지 도는 전체 기동 2회라 느려지면 `ApplicationContextRunner`로 줄일 수 있다 (지금 전체 스위트 11초, 문제 없음)
- **인계**: 서버 테스트 109개 통과(`server-gradle.sh test`). D-I27(devops)은 compose에 `./certs:/certs:ro` 볼륨을 붙이면 되고, `.gitignore`는 이미 `reading/infra/certs/`를 막는다. 저장소에 키 파일은 없다

## 2026-11-28 00:00 · D-I7a

- **목표**: 합성 책 페이지 이미지 도우미(`src/test`)와 채도 높은 영역의 사각형을 돌려주는 `HighlightDetector`. OpenCV 바인딩(JavaCV/OpenPNP) 중 ARM64 컨테이너에서 도는 것을 고르거나, JDK 내장 `java.awt.image`로 대체
- **한 일과 결정**: 백로그 D-I7a 행, 설계 6절, r4 6절, `capture` 패키지, 기존 단위 테스트 스타일을 먼저 읽었다. Maven Central에서 두 바인딩을 확인: OpenPNP `org.openpnp:opencv`는 4.9.0-0(2023-12-28)이 마지막이고 단일 jar 109.6MB, JavaCV `org.bytedeco:opencv` 4.14.0-1.5.14(2026-08-07)는 본체 2.0MB + linux-arm64 28.4MB + openblas 네이티브. 이 조각의 연산(HSV 임계값 + 4방향 연결 성분 + 사각형 합치기)은 순수 Java 150줄이면 되므로 **바인딩 없이 `java.awt.image`로 구현**했다(작업 지시의 "단순함 우선" 허용). 버린 안: 두 바인딩 모두 — 수십~백 MB 네이티브와 ARM64 로딩 위험을 질 이유가 없음. 전처리(원근·기울기 보정)가 필요해지면 JavaCV linux-arm64를 1순위로 재검토. 새 파일: `capture/detect/{PixelRect,ImageBytes,HighlightDetector}.java`, 테스트 `SyntheticPage`(바탕→형광→검은 단어 상자 순, PNG·JPEG 바이트)·`HighlightDetectorTests` 11개. 설계 6.2절 구현 메모·6.4절 갱신. 새 의존성 없음
- **문제와 해결**: (1) JDK `ImageIO.read(InputStream)`는 기본으로 임시 폴더에 `imageio*.tmp` 캐시 파일을 쓴다 → 전역 설정 대신 `MemoryCacheImageInputStream`으로 직접 디코딩하고, 테스트가 임시 폴더에 새 캐시 파일이 없음을 확인한다. (2) 글자가 줄 전체를 덮으면 형광 띠가 위아래 두 조각으로 갈린다 → `mergeGap`으로 합치고, 단어 사이 틈이 없는 최악 조건(`solidLines`)을 테스트로 고정했다(기본 8px면 2개, 글자 높이 이상이면 1개). (3) JPEG가 글자 테두리에 만드는 1~2px 색 띠 오탐 가능성 → `minThickness`(기본 6px) 추가
- **바로잡은 실수**: 첫 "끊긴 띠 합치기" 테스트가 단어 틈으로 이미 이어지는 이미지를 써서 합치기를 실제로 검증하지 못했다 → `solidLines` 옵션을 더해 고쳤다(컴파일 전). 컴파일·테스트는 1회 통과
- **확인 못 한 것**: 두 OpenCV 바인딩을 컨테이너에서 **실제로 돌려 보지는 않았다**(크기·날짜·플랫폼 목록만 확인). 임계값(S≥0.35, V≥0.45, 100px, 8px, 6px)은 합성 이미지 기준 가설 — 파스텔 하이라이트(S<0.35) 미탐, 어두운 크라프트지 오탐은 8절 실물 시험에서 조정. 합치기가 O(n²)라 잡티가 수천 개인 사진에서 느릴 수 있음(측정 안 함). inbox는 열린 질문 3개라 올리지 않았다(갈림길은 되돌리기 쉬운 쪽을 택함)
- **인계**: `server-gradle.sh test` 통과(BUILD SUCCESSFUL 11초), 테스트 120개(109 + 11). D-I7b는 `SyntheticPage`에 밑줄 그리기 옵션을 더하고 `ImageBytes.decode`를 그대로 쓰면 된다. 리뷰 포인트: `ImageBytes`가 정말 디스크를 안 건드리는지, `mergeNearby`의 재시작 루프 종료 조건, `PixelRect.expand`가 음수 좌표를 허용하는 점

## 2026-11-28 02:00 · D-I7b

- **목표**: 합성 이미지(글자 줄 + 글자 아래 가로선)에서 가로선 사각형을 찾는 `UnderlineDetector`. 글자 획을 가로선으로 오탐하지 않게, OpenCV 없이 `java.awt.image`로
- **한 일과 결정**: 백로그 D-I7b 행, 설계 6절, D-I7a의 `HighlightDetector`·`SyntheticPage`·테스트를 먼저 읽었다. 설계 6.2의 "이진화 → 긴 가로 커널 열기"만으로는 합성 글자 상자(18px 높이, 40~90px 폭)도 긴 가로 줄로 남으므로, **열기 전에 열(column)마다 세로 잉크 길이가 `maxThickness`(8px) 이하인 "가는" 픽셀만 남기는 단계**를 넣었다. 성분 높이 대신 픽셀별 세로 길이를 쓴 이유는 기울어진 손 밑줄(성분 높이 > 두께)을 놓치지 않기 위해(버린 안: 성분 높이 필터). 순서는 밝기 잉크 마스크(≤0.55) → 가는 픽셀 → 행별 닫기(`closeGap` 3px, 글자 꼬리가 선을 끊는 자리) → 행별 열기(`minLength` 40px) → 연결 성분. 연결 성분 코드는 `ConnectedComponents`로 뽑아 두 감지기가 공유. `SyntheticPage`에 밑줄(색·간격·두께·기울기)과 획 글자 모드(`strokeText`: 칸마다 세로 획 1 + 가로 획 2)를 더하고 미사용 `textColor`를 지웠다. 테스트 18개(없음 5, 있음 7, 임계값 3, 입력·옵션 3). 설계 6.1 그림·6.2 표·구현 메모·6.4·8절의 OpenCV 서술을 맞췄다. 새 의존성 없음
- **문제와 해결**: 테스트 1개 실패(`maxThickness` 테스트) — 12px 띠를 `gap 0`으로 꽉 찬 글자 상자에 붙여 그려 세로 잉크가 30px가 되어 `maxThickness 12`로도 당연히 빠졌다. 테스트 기하를 3px 간격으로 고쳐 통과. 감지기 코드는 바꾸지 않았다
- **바로잡은 실수**: `closeGap 0` 테스트의 첫 단언이 `hasSizeLessThan(n+1)`로 무의미했다 → 획 간격(18px)과 단어 틈(10px)으로 조각 최대 ≈32px < 40px임을 계산해 `isEmpty()`로 바꿨다(컴파일 전)
- **확인 못 한 것**: 임계값(0.55, 8px, 40px, 3px)은 합성 이미지 기준 가설. 한계(추정): 10px 넘는 굵은 마커 밑줄 미탐, 글자 몸통에 긴 구간이 닿은 선은 끊김(꽉 찬 상자 + `gap 0`은 못 찾음, 실제 글자는 꼬리 몇 점만 닿는다는 가정), 연한 연필 선(밝기 > 0.55) 미탐, 페이지 구분선·표 테두리 오탐(D-I7c가 단어 상자로 걸러야 함). 실물 사진 검증은 8절 시험 대기
- **인계**: `server-gradle.sh test` 통과(BUILD SUCCESSFUL 11초), 테스트 138개(120 + 18). D-I7c는 `HighlightDetector`·`UnderlineDetector` 결과를 `WordBox`와 겹치면 되고, 밑줄은 "단어 상자 바로 아래 0~50%, 폭 60% 이상"을 거기서 판정. 리뷰 포인트: `thinMask`의 세로 길이 기준이 기울어진 선에 맞는지, `closeHorizontally` 제자리 수정 루프의 인덱스(x를 안쪽 while로 전진), 획 글자의 바닥 획이 `closeGap`보다 넓은 틈(5px)에만 의존하는 점

## 2026-11-28 04:00 · D-I7c

- **목표**: OCR 단어 상자(`WordBox`)와 D-I7a·b의 형광·밑줄 사각형을 겹쳐 "표시된 단어"를 돌려주는 `MarkedWordFinder`. 겹침 기준은 설정값, 급경사 밑줄 한계 명시, 종합 테스트, 디스크 미접촉 테스트 강화
- **한 일과 결정**: 백로그 D-I7c 행, 설계 6.1·6.2절, `HighlightDetector`·`UnderlineDetector`·`PixelRect`·`SyntheticPage`와 기존 테스트를 먼저 읽었다. 새 파일 `capture/detect/{WordBox,MarkType,MarkedWord,MarkedWordFinder}.java`. 규칙은 설계 숫자 그대로: 형광은 겹친 넓이 합 ÷ 단어 넓이 ≥ 0.5, 밑줄은 세로 중심이 "바닥 ~ 바닥 + 글자 높이 × 0.5" 띠 안인 가로선들의 **x 구간을 합친** 길이 ÷ 단어 폭 ≥ 0.6(겹치는 조각은 한 번만 셈). 세 숫자는 `Options`. 출력은 표시 있는 단어만 입력 순서로, `index`(입력 위치)를 붙여 D-I8 구간 묶기가 쓰게 했다. `find(byte[], words)`는 이미지를 한 번 디코딩해 두 감지기에 `BufferedImage`로 넘긴다. 버린 안: 단어·밑줄 `intersects`만 보기(다음 줄 밑줄·구분선 못 가름), 띠를 상자 안쪽까지 넓히기(OCR 상자의 디센더 포함 여부를 모름). `SyntheticPage`에 `wordBoxes()`·`wordsOnLine()`을 더하고 `drawText`가 같은 배치를 쓰게 고쳤다. 급경사 한계는 `UnderlineDetector` javadoc·설계 6.2에 수치로 적었다: 기울기 > 두께 ÷ minLength(3/40 ≈ 열 13개당 1px)면 행별 열기에서 선 전체가 사라져 **빈 목록**(조각이 아님). 테스트 22개(경계 12, 순서·빈 입력·옵션 4, 합성 종합 3 — 형광+밑줄+둘 다+구분선 PNG, JPEG, 표시 없음 —, 급경사 1, 디스크 1, 입력 1). 디스크 테스트는 `ImageIO.setUseCache(true)` + `setCacheDirectory(@TempDir)`로 파일 캐시를 강제해 캐시 폴더에 파일이 하나도 안 생김을 본다(기존 `imageio*.tmp` 검사도 유지). 설계 6.2절에 D-I7c 구현 메모 추가. 새 의존성 없음
- **문제와 해결**: 없음(컴파일·테스트 1회 통과, BUILD SUCCESSFUL 13초)
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 임계값(0.5, 0.6, 0.5)은 설계 가설 그대로 — 실제 OCR 상자가 디센더·밑줄까지 포함하면 `underlineBandRatio`를 조정해야 한다(8절 실물 시험). 기울어진 밑줄은 사각형 하나의 세로 중심을 모든 단어에 같이 쓰므로 띠 높이를 넘는 경사면 양 끝 단어가 빠질 수 있다(추정, 합성 6px 경사는 통과). 겹치는 형광 조각의 넓이 과대 계산은 감지기가 합쳐 두므로 드물다고 봄(추정). OCR 원본 좌표와 축소 이미지의 비율 맞추기는 D-I8 몫
- **인계**: `server-gradle.sh test` 통과, 테스트 160개(138 + 22). D-I8은 `MarkedWordFinder.find(imageBytes, words)`를 부르고 `MarkedWord.index`가 연속인 것들을 한 구간으로 묶으면 된다. 리뷰 포인트: `underlineCoverage`의 띠 경계 비교(≥ 바닥, ≤ 바닥+띠)와 `mergedLength`의 구간 합치기, 디스크 테스트가 `ImageIO` 전역 설정을 `finally`에서 되돌리는지, `SyntheticPage.drawText` 리팩터링이 기존 29개 감지기 테스트 결과를 바꾸지 않았는지(모두 통과)

## 2026-11-28 04:00 · D-I7c (수정)

- **목표**: 리뷰 반려(조건 4) 반영 — 디스크 미접촉 테스트가 결함을 실제로 잡게 고친다
- **한 일과 결정**: `MarkedWordFinderTests`의 ImageIO 캐시 테스트 1개만 고쳤다. 기존 "캐시 폴더가 비어 있음" 검사는 JDK가 디코딩 종료 시 캐시 파일을 지우므로 늘 통과하는 가짜 검사였다(리뷰어 지적이 맞다). 이제 `setUseCache(true)` + `setCacheDirectory(폴더)` 뒤 **그 폴더를 지운다** — 어디서든 파일 캐시(`FileCacheImageInputStream` → `createTempFile`)를 쓰면 `NoSuchFileException`으로 디코딩이 실패하므로, `find`가 정상 결과를 돌려주는 것이 파일 캐시 미사용의 증명. `setCacheDirectory`가 호출 시점에 폴더 존재를 요구하고 JUnit `@TempDir` 정리와 섞이지 않게 `Files.createTempDirectory`로 직접 만들고 `finally`에서 전역 설정 복원 + `deleteIfExists`. 쓰지 않게 된 `imageioTempFiles` 도우미와 import를 지웠다
- **문제와 해결**: 없음(`cleanTest test` 1회 통과, BUILD SUCCESSFUL 12초)
- **바로잡은 실수**: 첫 제출의 디스크 테스트가 "강화"라는 이름과 달리 아무것도 증명하지 못했다. 사후 상태 검사 대신 실패 조건을 강제하는 쪽으로 고쳤다
- **확인 못 한 것**: 이 테스트가 `ImageIO` 전역 상태를 바꾸므로 테스트를 병렬로 돌리게 바꾸면 다른 클래스의 디코딩과 섞일 수 있다(지금 Gradle 기본 순차 실행)
- **인계**: 테스트 160개(변동 없음) 통과. 기존 `HighlightDetectorTests`·`UnderlineDetectorTests`의 `imageio*.tmp` 검사도 같은 이유로 약하지만 이번 지시 범위(테스트 1개) 밖이라 두었다 — 후속 정리 후보

## 2026-11-28 06:00 · D-I8

- **목표**: `POST /api/captures` — `OcrClient` 인터페이스 + 가짜, D-I7 모듈로 표시 구간 묶기, 원본 이미지·전체 글 미저장(`captures`에는 통계만), 크기·횟수 제한, 감지기 호출 전 장축 축소 필수
- **한 일과 결정**: 백로그 D-I8·D-I28 행, 설계 5·6·9절, r4 5절, `capture/detect` 코드·테스트를 먼저 읽었다. 새 파일 `capture/{OcrClient, FakeOcrClient, CaptureProperties, ImagePreparer, MarkFinder, CaptureConfiguration, CaptureText, CaptureResponse, CaptureService, CaptureController}.java`, `ImageBytes` 공개 + 픽셀 상한 디코딩·메모리 JPEG 인코딩, `ApiException`에 413·429, 핸들러에 멀티파트 상한(413)·파트 없음(400)·미디어 타입(415). 핵심 결정 ① **OCR에도 줄인 이미지를 보낸다** → OCR 좌표와 감지기 좌표가 같은 이미지 기준이라 비율 변환이 사라진다(버린 안: 원본을 OCR에 보내고 좌표 나누기 — 전송량·요금이 크고 CLOVA 권장 1,960px 초과). ② 감지 단계를 `MarkFinder` 인터페이스로 감싸 테스트가 "감지기에 들어간 이미지 크기"를 기록할 수 있게 했다(4,000×3,000 → 2,000×1,500 확인). ③ **멀티파트 `file-size-threshold`를 11MB로** — Boot 기본 0B는 업로드 전체를 임시 파일로 써서 9절(원본 미저장)을 어긴다. ④ 압축 폭탄은 헤더만 읽어 픽셀 수(5천만)로 거른다. 응답은 `{captureId, text, spans[]{text,start,end,firstWordIndex,lastWordIndex,marks}}`. 테스트 24개(API 11, 전처리 7, 구간·가짜 OCR 4, 실제 Tomcat 디스크 2). `SyntheticPage`를 public으로 열어 `capture` 패키지 테스트가 재사용. 설계 5절 API 행·6.4절 구현 메모 갱신. 새 의존성 없음
- **문제와 해결**: (1) MockMvc는 서블릿 멀티파트 파싱을 거치지 않아 임시 파일 여부를 못 본다 → RANDOM_PORT로 실제 Tomcat을 띄우고 `java.net.http`로 멀티파트를 직접 보냈다. 사후 검사는 Tomcat이 요청 끝에 파일을 지워 늘 통과하므로(D-I7c 반려와 같은 함정) **요청 처리 중**(가짜 OCR 호출 시점)에 임시 폴더를 보고, 기본값 0B로 돌린 두 번째 컨텍스트에서 같은 검사가 파일을 실제로 잡는 유효성 테스트를 함께 두었다 — 둘 다 통과(기본값은 정말 디스크에 쓴다). (2) Boot 4에서 `@LocalServerPort` 패키지가 달라 컴파일 실패 → `@Value("${local.server.port}")`로 대체
- **바로잡은 실수**: 픽셀 폭탄 단위 테스트에서 "상한을 풀면 본문 없음 오류"를 4억 픽셀 헤더로 보려 했다가 디코더가 1.2GB 할당을 시도해 OOM이 날 수 있음을 깨닫고, 100×100 헤더 + 작은 상한으로 바꿨다(컴파일 전). `sed`로 공개 범위를 한 번에 바꾸려다 허용 목록에 막혀 Edit로 했다
- **확인 못 한 것**: EXIF 회전 보정 없음(실물 시험에서 방향 문제 확인 필요). 하루 한도 검사와 행 저장 사이 경쟁은 감수(한두 장 초과 가능). `CaptureApiTests`에 deprecated API 경고 1건(어느 호출인지 미확인, 동작 영향 없음). `spring.servlet.multipart.*` 키가 Boot 4에서도 유효함은 디스크 테스트 통과로 간접 확인. 상한 숫자(10MB·5천만px·2,000px·50장)는 모두 가설
- **인계**: `server-gradle.sh test` 통과(BUILD SUCCESSFUL 16초), 테스트 184개(160 + 24). 미니앱 B2·B3(D-I5c "준비 중")은 `multipart/form-data`의 `image` 파트로 올리고 `text`+`spans`로 미리 선택을 그리면 된다(좌표는 안 보냄). D-I28(기존 감지기 테스트의 imageio 검사 강화)은 손대지 않았다. 리뷰 포인트: `CaptureUploadDiskTests`가 `java.io.tmpdir` 아래 폴더를 만들고 지우지 않는 점(비어 있음), `CaptureService`가 트랜잭션 없이 `users.findById` → `captures.save`를 따로 하는 점, `CaptureText`의 줄 경계 구간 합치기

## 2026-11-29 04:00 · D-I30

- **목표**: 사진 API 비차단 후속 1 — 픽셀 상한 5천만 → 2~3천만 하향 검토(메모리 근거로 값 결정), 413 오류 문구의 "10MB" 하드코딩을 `CaptureProperties` 값에서 만들기, 설정을 바꾸면 문구가 따라가는 테스트
- **한 일과 결정**: 백로그 D-I8·D-I30 행, 설계 6.4절, `CaptureProperties`·`CaptureService`·`ImagePreparer`·`ImageBytes`·`ApiExceptionHandler`·capture 테스트, `infra.md`의 메모리 한도(768MB, 힙 75%)를 먼저 읽었다. ① **픽셀 상한 2,500만**(기본값·`application.properties`). 계산: 디코딩 버퍼가 픽셀당 3~4B(16비트 PNG 8B)라 5천만 = 150~200MB(최악 400MB), 2,500만 = 75~100MB(최악 200MB); 힙 ≈ 576MB에서 가상 스레드로 동시 요청 상한이 없으니 5천만은 2건 겹침에 위험. 2,500만은 폰 기본 촬영 최대 24MP(5,712×4,284 ≈ 2,447만)를 통과시키고 48·50MP 모드는 거른다. 버린 안: 2천만(24MP를 막음), 3천만(24~48MP 사이에 흔한 크기가 없어 여유만 늘고 최악 240MB). ② 문구는 `CaptureProperties.imageTooLargeMessage()`("이미지는 10MB까지 올릴 수 있습니다.", MB로 안 떨어지면 KB·B) 한 곳에서 만들고, 서비스 바이트 검사와 서블릿 멀티파트 상한 핸들러가 같이 쓴다. 멀티파트 핸들러는 `common.ApiExceptionHandler`에서 빼서 `capture.CaptureUploadAdvice`로 옮겼다(공통 핸들러가 capture 설정에 기대지 않게; 버린 안: 공통 핸들러에 `CaptureProperties` 주입). 테스트 5개 추가: `CapturePropertiesTests`(기본값·문구 3), `CaptureLimitMessageTests`(실제 Tomcat, 상한 1MB·서블릿 2MB로 두고 서비스 경로와 서블릿 경로 모두 "1MB" 문구 확인 2). 설계 5절 API 행·6.4절(압축 폭탄 계산, 413 문구 메모) 갱신. 새 의존성 없음
- **문제와 해결**: 새 파일에서 deprecated 경고 → Spring 7이 `HttpStatus.PAYLOAD_TOO_LARGE`를 `CONTENT_TOO_LARGE`로 바꾼 것(7.0.0 javadoc 확인). `ApiException.payloadTooLarge`와 테스트의 `isPayloadTooLarge()`도 함께 바꿔 D-I8 때 남았던 `CaptureApiTests` 경고 1건이 사라졌다
- **바로잡은 실수**: 없음(컴파일·테스트 2회 모두 통과, 두 번째는 deprecation 정리 후 재확인)
- **확인 못 한 것**: 바이트/픽셀 수치는 JDK `ImageIO` 기본 `BufferedImage` 타입 기준 계산이고 컨테이너에서 힙을 실측하지는 않았다. 24MP·48MP 기기 수치와 "48MP 사진은 10MB도 넘기 쉽다"는 추정. 16비트 PNG(픽셀당 8B)를 따로 막는 것은 "나중". `reading/web/src/fake/fakeApi.ts`의 가짜 오류 문구가 아직 "5천만 픽셀"을 말한다(frontend 몫, 비차단)
- **인계**: `server-gradle.sh test` 통과(BUILD SUCCESSFUL 17초), 테스트 189개(184 + 5). 운영에서 `app.capture.max-image-bytes`를 바꾸면 `spring.servlet.multipart.max-file-size`도 같은 값으로 맞춰야 한다(문구는 app 값에서 나옴). 리뷰 포인트: `CaptureLimitMessageTests`가 두 상한을 다르게 둔 이유(두 경로를 한 컨텍스트로 보기), `imageTooLargeMessage`의 단위 분기, 2,500만이 24MP(2,447만)와 가까운 점
