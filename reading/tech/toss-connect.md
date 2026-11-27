# 토스 서버 API(anonKey 교환) 실제 연결 절차

- 상태: 초안 (2026-11-27, D-I24). 코드는 준비됐고 **실제 인증서·연결은 아직 하지 않았다.** 대표가 아래 절차를 밟을 때 함께 켠다.
- 대상 코드: `reading/server/src/main/java/com/fold8/reading/toss/` — `TossUserClient`(인터페이스), `FakeTossUserClient`(기본), `RealTossUserClient`(실제), `TossClientConfiguration`(선택·mTLS 주입), `TossProperties`(설정)
- 근거: [사용자 식별 키 API](https://developers-apps-in-toss.toss.im/api/user-key), [서버 API 이용하기](https://developers-apps-in-toss.toss.im/documentation/integration/server-api), [인증](https://developers-apps-in-toss.toss.im/api/auth), [응답 형식](https://developers-apps-in-toss.toss.im/api/response-format) — 모두 2026-11-27 확인
- 표시: **(확인)** 공식 문서로 확인 · **(추정)** 문서에 없어 추정 · **⚠️** 대표 확인 필요

## 1. 무엇이 어떻게 붙어 있나

```
미니앱 createAnonymousKeyAuthCode() ──code──▶ POST /api/session ──▶ TossUserClient.exchangeAnonKey(code)
                                                                    ├─ fake (기본): "fake:<anonKey>#…" 규칙, 토스 호출 없음
                                                                    └─ real: mTLS POST https://apps-in-toss-api.toss.im
                                                                             /api-partner/v1/apps-in-toss/users/anon-key/exchange
```

| 설정 | 기본값 | 뜻 |
| --- | --- | --- |
| `app.toss.user-client` (`APP_TOSS_USER_CLIENT`) | `fake` | `real`로 바꾸면 실제 호출 |
| `app.toss.ssl-bundle` (`APP_TOSS_SSL_BUNDLE`) | 비어 있음 | mTLS 인증서를 담은 SSL 번들 이름. `real`이면 **필수** — 비어 있거나 없는 이름이면 서버가 시작하지 않는다 (의도: 인증서 없는 real이 조용히 떠서 첫 사용자 요청에서 터지는 것을 막음) |
| `spring.ssl.bundle.pem.<이름>.keystore.certificate` | — | 콘솔에서 받은 `*_public.crt` 경로 |
| `spring.ssl.bundle.pem.<이름>.keystore.private-key` | — | 콘솔에서 받은 `*_private.key` 경로 |
| `app.toss.base-url` | `https://apps-in-toss-api.toss.im` | 바꿀 일 없음. 테스트에서만 가짜 서버 주소 |
| `app.toss.connect-timeout` / `read-timeout` | `3s` / `5s` | 세션 발급은 사용자가 화면에서 기다리는 요청이라 짧게 끊는다 |

응답 처리 **(확인: user-key, response-format)**:

| 토스 응답 | 서버 동작 | 미니앱이 받는 것 |
| --- | --- | --- |
| HTTP 200, `resultType: SUCCESS`, `success.anonKey` | 사용자 찾기·만들기 → 세션 발급 | `201 {token, expiresAt, newUser}` |
| `error.errorCode: "4011"` (코드 틀림·5분 만료·이미 사용) | `TossAuthException` | `401 INVALID_AUTH_CODE` → "다시 시도" |
| `error.errorCode: "4095"` (미니앱당 분당 3,000회 한도) | `TossUnavailableException` + `error.data.retryAfterSeconds` | `503 TOSS_UNAVAILABLE` + `Retry-After` 헤더 |
| 연결 실패·시간 초과·TLS 핸드셰이크 실패(인증서 문제 포함) | `TossUnavailableException` | `503 TOSS_UNAVAILABLE` |
| 그 밖 (`resultType` FAIL/HTTP_TIMEOUT/… + 모르는 errorCode, HTTP 400 검증 실패, JSON 아닌 5xx, anonKey 없는 SUCCESS) | `UpstreamException` | `502 UPSTREAM_ERROR` |

로그에는 errorCode·HTTP 상태·`reason`·anonKey **길이**만 남기고, 인증 코드와 anonKey 값은 남기지 않는다.

## 2. 대표가 할 일 (순서대로)

### 2.1 인증서 발급 **(확인: 서버 API 이용하기)**

1. 앱인토스 콘솔에서 워크스페이스·미니앱을 고른다 → 왼쪽 메뉴 **개발 > mTLS 인증서** → **+ 발급받기**.
2. 인증서 이름을 넣는다 (공백·한글·특수문자 불가, 예: `reading-prod-2026`).
3. `mTLS_인증서_<발급일>.zip`이 내려온다. 안에 **`<이름>_public.crt`(PEM 인증서)**, **`<이름>_private.key`(PEM 개인 키)**. 비밀번호·p12는 없다.
4. 키 파일은 **저장소에 넣지 않는다.** 루트 `.gitignore`가 `reading/infra/.env`(`.env` 패턴)와 `reading/infra/certs/*`(`.gitkeep`만 예외), 그리고 어느 폴더에 있든 `*.key`·`*.crt`·`*.pem`을 막는다 (D-I26·D-I27, 2026-11-27). 받은 zip은 `reading/infra/certs/`에 풀면 된다 — 이 폴더는 compose가 서버 컨테이너의 `/certs`에 읽기 전용으로 붙인다. 확인: `git check-ignore -v reading/infra/certs/x.key`가 `.gitignore` 규칙을 가리켜야 하고, `git status`에 `.crt`·`.key`가 보이면 안 된다.
   - 서버 테스트가 이 설정 경로를 검증한다: `RealTossClientContextTests`는 테스트 안에서 자가 서명 PEM을 만들어 `real` + `spring.ssl.bundle.pem.toss.*`로 컨텍스트가 뜨는지, `RealTossClientMissingBundleTests`는 번들이 비었거나 이름이 틀리면 서버가 시작하지 않는지 본다. 저장소에 키 파일은 없다.
5. 만료일은 콘솔 인증서 목록에서 본다. 유효 기간은 문서에 없다 **(확인 못함)**. 무중단 교체를 위해 인증서를 2개 이상 등록할 수 있다.

### 2.2 로컬에서 먼저 켜 보기 (compose)

1. zip을 `reading/infra/certs/`에 푼다. `docker-compose.yml`의 server 서비스가 이 폴더를 `./certs:/certs:ro`로 붙여 두었다 (D-I27, 2026-11-27). 인증서가 없을 때(fake)는 `.gitkeep`만 있는 빈 폴더가 마운트되고 서버는 그대로 뜬다.
2. `reading/infra/.env`에 추가 (본보기는 `example.env`):

   ```
   APP_TOSS_USER_CLIENT=real
   APP_TOSS_SSL_BUNDLE=toss
   SPRING_SSL_BUNDLE_PEM_TOSS_KEYSTORE_CERTIFICATE=file:/certs/reading-prod-2026_public.crt
   SPRING_SSL_BUNDLE_PEM_TOSS_KEYSTORE_PRIVATE_KEY=file:/certs/reading-prod-2026_private.key
   ```

3. `docker-compose.yml` server 서비스 `environment`의 주석 처리된 세 줄(`APP_TOSS_SSL_BUNDLE`, `SPRING_SSL_BUNDLE_PEM_TOSS_KEYSTORE_CERTIFICATE`, `…_PRIVATE_KEY`)의 주석을 푼다. compose의 `.env`는 `${…}` 치환에만 쓰이고 컨테이너에 자동으로 넘어가지 않아서, `environment`에 적어야 서버가 받는다. fake일 때 미리 풀어 두지 않는 이유: 빈 값으로 `toss` PEM 번들이 등록되려 해 기동이 실패할 수 있다 **(추정: 시험하지 않음)**.
4. `docker compose -f reading/infra/docker-compose.yml up --build` → `curl -s http://127.0.0.1:8080/actuator/health`가 `UP`.

서버가 뜨지 않으면 로그 첫 오류를 본다:
- `app.toss.ssl-bundle ... 필요합니다` → 번들 이름이 비었다 (compose의 주석을 안 풀었거나 `.env` 값이 비었다).
- `NoSuchSslBundleException` → `APP_TOSS_SSL_BUNDLE` 값과 `SPRING_SSL_BUNDLE_PEM_<이름>_…`의 `<이름>`이 다르다.
- PEM 읽기 오류(파일 없음) → `.env`의 파일 이름이 `certs/`에 푼 실제 이름과 같은지, 경로가 `file:/certs/…`(컨테이너 안 경로)인지 확인.
- `Permission denied` → 서버는 비루트(uid 10001)로 돌아서 키 파일이 읽히지 않을 수 있다. Docker Desktop(Mac)은 보통 문제없고, Linux 호스트에서는 `chmod 644` 또는 그룹 읽기 권한이 필요하다 **(추정: 실행 전)**.

### 2.3 실기기로 확인 (device-check.md 7·8번)

미니앱을 서버 모드로 올리고 토스 앱에서 연다. 보는 것:
- 서버 로그 `POST /api/session` → `201`. 401이면 서버 로그의 `anonKey 교환 실패: errorCode=4011`(코드 문제)인지, 503이면 `토스 anonKey 교환: 서버에 닿지 못했습니다`(네트워크·인증서)인지 가른다.
- TLS 핸드셰이크 실패는 503 쪽에 `ResourceAccessException` 메시지로 찍힌다. 인증서가 **그 미니앱**의 것인지(코드는 발급한 미니앱의 인증서로만 교환된다, **확인: user-key**) 확인.
- 첫 성공 때 로그에 남는 **anonKey 길이**를 적어 둔다 → `users.anon_key VARCHAR(255)`를 늘릴지 결정 (`backend-design.md` 3절 ⚠️).
- 토스 앱을 지우고 다시 설치해도 같은 사용자인지 (`backend-design.md` 3절 ⚠️).

### 2.4 운영 **(D-E3에서 이어 씀)**

- 인증서·키는 AWS Parameter Store(SecureString)에 두고 서버 시작 시 파일로 내려받아 위 환경 변수로 준다 (`infra.md` 4절). 방법은 D-E3.
- **아웃바운드 방화벽**을 쓰면 `apps-in-toss-api.toss.im` → `117.52.3.192`, `211.115.96.192`, `106.249.5.192` (443)을 열어야 한다 **(확인: 서버 API 이용하기)**. 인바운드(토스 → 우리 서버) 목록은 지금 쓰지 않는다 (콜백 API 없음).
- 교체: 새 인증서를 발급해 두 번째 번들로 올리고 `APP_TOSS_SSL_BUNDLE`을 바꿔 재시작 → 옛 인증서 삭제. Spring SSL 번들은 파일 변경 감시(`reload-on-update`)도 지원하지만 서버 1대라 재시작이 더 단순하다.

## 3. 설계 선택 (고른 안 / 버린 안)

| 선택 | 이유 | 버린 안 |
| --- | --- | --- |
| `spring-boot-starter-restclient` 의존성 추가 | Boot 4에서는 webmvc 스타터에 `RestClient.Builder` 자동 구성이 없다 (`gradle dependencies`로 확인). Boot가 버전을 관리하고 Maven Central에서 받는다 | `RestClient.create()`만 쓰기 — Boot의 Jackson 설정·`HttpClientSettings`를 못 쓴다 |
| HTTP 클라이언트는 **JDK `HttpClient`** (`ClientHttpRequestFactoryBuilder.jdk()`) | 의존성 0, SSL 번들의 `SSLContext`를 그대로 받는다, HTTP/2 | Apache HttpClient 5 — 커넥션 풀 세부 설정은 좋지만 POST 1종에 과하다 |
| 인증서는 **Spring SSL Bundle(PEM)** | 콘솔이 PEM 두 장을 주므로 변환 없이 경로만 넣는다. 번들 이름을 설정으로 받아 교체가 쉽다 | PKCS12로 변환 — `openssl` 작업이 늘고 비밀번호가 하나 더 생긴다 |
| `real`인데 번들이 없으면 **시작 실패** | 설정 실수를 배포 직후에 안다 | 첫 요청에서 실패 — 사용자가 먼저 겪는다 |
| 4095·연결 실패는 **503 + Retry-After** | 사용자 잘못(401)과 구분. 미니앱 `SessionGate`의 "잠시 후 다시" 문구와 맞다 | 모두 401 — 사용자가 코드를 다시 받아도 소용없는 상황을 가린다 |
| 응답 해석은 `exchange()`로 상태 코드와 본문을 한곳에서 | 비즈니스 오류가 HTTP 200으로 오는 API라 상태 코드만으로 분기할 수 없다 | `retrieve()` + `onStatus` — 200 FAIL을 따로 또 처리해야 한다 |

## 4. 확인 못한 것 · 대표가 정할 것

- **실제 mTLS 핸드셰이크는 한 번도 해 보지 못했다.** 테스트는 가짜 서버(`MockRestServiceServer`)와 번들 주입 지점까지다. 인증서를 받은 날 2.2·2.3을 함께 한다.
- 인증서 유효 기간, 테스트(샌드박스) 환경·테스트 인증서 유무: 문서에 없다. 샌드박스가 없다면 첫 교환부터 운영 미니앱 인증서로 한다.
- 인증서의 CN이 미니앱 식별에 쓰인다는 것은 user-key 영문 문서에만 있고 인증 문서에는 없다. 코드는 CN을 보지 않으므로 영향 없음.
- 서버 1대에 `RestClient` 하나(커넥션 재사용)라 분당 3,000회 한도는 사용자 1만 명 규모에서도 닿지 않는다 **(추정: 세션 발급은 30일에 한 번 + 재설치)**.
- 비용: anonKey 교환 API는 무료 **(추정: 문서에 요금 언급 없음)**. 사용자 100/1,000/10,000명 모두 0원.
