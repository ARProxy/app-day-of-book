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
