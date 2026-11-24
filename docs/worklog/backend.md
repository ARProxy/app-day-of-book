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
