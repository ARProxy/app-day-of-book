# 독서 앱 인프라 v0.1 — 로컬 실행·컨테이너 이미지·CI

> 2026-11-27 (D-I6). 담당: devops.
> 이 문서는 "지금 돌릴 수 있는 것"(로컬 실행, 이미지 빌드, CI)을 다룬다. AWS 구성·비용·mTLS 인증서·백업은 **D-E3**에서 이 문서에 이어 쓴다 (8절에 자리만 잡아 두었다).
> 대표 결정(2026-11-23): AWS 서울 리전, Mac에는 아무것도 설치하지 않고 빌드·테스트는 전부 컨테이너로.

## 1. 한눈에

| 파일 | 역할 | 쓰는 사람 |
| --- | --- | --- |
| `reading/infra/docker-compose.yml` | 로컬에서 MySQL 9.7 + 서버를 한 번에 띄운다 | 대표(로컬 확인), 미니앱 개발 시 API 상대 |
| `reading/infra/example.env` | compose가 읽는 `.env`의 본보기. `.env`는 커밋되지 않는다 | 대표 |
| `reading/infra/certs/` | 토스 mTLS 인증서(PEM) 자리. 서버 컨테이너의 `/certs`에 읽기 전용으로 마운트. `.gitkeep`만 커밋되고 안의 파일은 `.gitignore`가 막는다 (D-I27) | 대표(인증서 발급 뒤), [toss-connect.md](toss-connect.md) 2.2절 |
| `reading/server/Dockerfile` | 서버 이미지. build(JDK 25) → extract(레이어) → runtime(JRE 25, 비루트) | compose, CI, 나중에 ECR·EC2 |
| `reading/server/.dockerignore` | 빌드 컨텍스트에서 `build/`, `.gradle/` 등을 뺀다 | docker build |
| `.github/workflows/server-ci.yml` | GitHub Actions: 서버 테스트 → 이미지 빌드 확인. **push·배포 없음** | 저장소를 GitHub에 올린 뒤 |
| `harness/bin/server-gradle.sh` | 하네스의 검증 명령 (JDK 25 컨테이너 + MySQL 9.7 컨테이너). 에이전트는 못 고친다 | 하네스·에이전트 |

```mermaid
flowchart LR
  subgraph local["로컬 (docker compose)"]
    S1["server:8080<br>reading-server:local"] --> M1[("mysql:9.7<br>volume mysql-data")]
  end
  subgraph ci["GitHub Actions (server-ci.yml)"]
    T["test job<br>JDK 25 + mysql:9.7 서비스"] --> I["image job<br>docker build, push: false"]
  end
  subgraph later["운영 (D-E3에서 확정, 아직 없음)"]
    ECR["ECR"] -.-> EC2["EC2 (Docker)"] -.-> RDS[("RDS MySQL")]
  end
  I -. "대표가 버튼을 누르는 별도 워크플로" .-> ECR
```

## 2. 로컬 실행 (docker compose)

전제: Docker Desktop(또는 Docker Engine 23+, BuildKit 기본). 저장소 루트에서 실행한다.

```bash
# (선택) 비밀번호·포트를 바꾸고 싶으면
cp reading/infra/example.env reading/infra/.env     # 값 수정. .env는 .gitignore에 있다

# DB + 서버 (첫 실행은 이미지 빌드 때문에 몇 분 걸린다: Gradle 9.9.2 배포판 + 의존성 내려받기)
docker compose -f reading/infra/docker-compose.yml up --build

# 확인
curl -s http://127.0.0.1:8080/actuator/health        # {"status":"UP"}
curl -s -X POST http://127.0.0.1:8080/api/session -H 'Content-Type: application/json' -d '{"authCode":"any"}'
#   → fake TossUserClient라 아무 값이든 세션이 나온다 (backend-design.md 3절)

# DB만 (IDE에서 서버를 직접 띄울 때. 서버에는 SPRING_DATASOURCE_URL=jdbc:mysql://127.0.0.1:3306/reading 을 준다)
docker compose -f reading/infra/docker-compose.yml up mysql

# 끄기 / 데이터까지 지우기
docker compose -f reading/infra/docker-compose.yml down
docker compose -f reading/infra/docker-compose.yml down -v
```

구성 결정과 이유:

- **MySQL은 127.0.0.1에만 포트를 연다.** 카페 와이파이 등에서 같은 망의 기기에 DB가 보이지 않게.
- **healthcheck는 TCP(`-h 127.0.0.1`)로 ping** 한다. MySQL 이미지는 초기화용 임시 서버를 먼저 띄우는데 그것은 소켓만 열어서, 소켓 ping은 "준비됨"을 거짓으로 알린다. `server-gradle.sh`와 같은 방식이다.
- **서버는 `depends_on: condition: service_healthy`** 로 DB가 준비된 뒤 뜬다. Flyway가 시작 시 V1~V3 마이그레이션을 적용하므로 빈 DB여도 바로 쓸 수 있다.
- **문자셋·콜레이션을 서버 명령줄로 고정**(`utf8mb4`, `utf8mb4_0900_ai_ci`)해 V1 스키마와 같게 했다.
- **DB 데이터는 named volume(`mysql-data`)** 에 남는다. `down -v`를 해야 지워진다. 하네스 테스트(`server-gradle.sh`)는 반대로 tmpfs를 써서 매번 비운다.
- **서버 메모리 한도 768 MB**, JVM 힙은 그 75%(Dockerfile의 `JAVA_TOOL_OPTIONS`). 작은 EC2(1 GB 급)와 비슷한 조건에서 미리 본다. 실제 인스턴스 크기는 D-E3 비용표에서 정한다.
- **인증서 폴더 `./certs`를 `/certs:ro`로 마운트**한다 (D-I27). 기본(fake)에서는 `.gitkeep`만 있는 빈 폴더라 영향이 없고, real로 바꿀 때 콘솔에서 받은 PEM을 여기에 풀고 `environment`의 주석 세 줄을 푼다 — 절차는 [toss-connect.md](toss-connect.md) 2.2절. 환경 변수를 주석으로 둔 이유: compose의 `.env`는 컨테이너에 자동 전달되지 않아 `environment`에 적어야 하는데, fake일 때 빈 값으로 넘기면 Spring이 빈 PEM 번들을 만들려 해 기동이 깨질 수 있다 (추정: 시험하지 않음). 호스트 폴더가 없어도 compose가 만들어 주지만 Linux에서는 root 소유가 되므로 `.gitkeep`으로 항상 두었다.
- compose 프로젝트 이름은 `reading`이라 컨테이너는 `reading-mysql-1`, `reading-server-1`로 뜬다. 하네스 테스트 컨테이너(`fold8-test-mysql`, 네트워크 `fold8-test-net`)와 이름·네트워크가 겹치지 않는다. 단 **포트 3306은 compose의 MySQL만 호스트에 연다**(하네스 것은 포트를 열지 않음)라 충돌 없다.

## 3. 컨테이너 이미지 (`reading/server/Dockerfile`)

```bash
docker build -t reading-server:local reading/server
docker run --rm -p 127.0.0.1:8080:8080 \
  -e SPRING_DATASOURCE_URL=jdbc:mysql://host.docker.internal:3306/reading \
  -e SPRING_DATASOURCE_USERNAME=reading -e SPRING_DATASOURCE_PASSWORD=reading \
  reading-server:local
```

세 단계와 이유:

| 단계 | 베이스 | 하는 일 | 이유 |
| --- | --- | --- | --- |
| build | `eclipse-temurin:25-jdk` | `./gradlew bootJar -x test` | Mac에 JDK를 두지 않는다. 하네스가 쓰는 것과 같은 이미지라 결과가 같다. 테스트는 MySQL이 필요해 여기선 건너뛰고 CI·`server-gradle.sh`가 맡는다 |
| extract | `eclipse-temurin:25-jre` | `java -Djarmode=tools -jar application.jar extract --layers --destination extracted` | 의존성(≈55 MB, 거의 안 바뀜)과 애플리케이션 코드(수백 KB, 자주 바뀜)를 다른 이미지 레이어에 둔다. 코드만 바꾼 배포에서 ECR 전송·EC2 pull이 작아진다. Spring Boot 공식 Dockerfile 문서의 방법 (https://docs.spring.io/spring-boot/reference/packaging/container-images/dockerfiles.html , 2026-11-27 확인) |
| runtime | `eclipse-temurin:25-jre` | 레이어 4개 복사, `USER app`, `HEALTHCHECK`, `ENTRYPOINT java -jar application.jar` | JRE만 있어 JDK 이미지보다 작다. 비루트 사용자(uid 10001). `linux/amd64`·`linux/arm64` 둘 다 있어 Graviton(ARM) EC2를 고르더라도 그대로 쓴다 (Docker Hub 태그 목록 2026-11-27 확인) |

버린 안:
- **Spring Boot 빌드팩(`bootBuildImage`)**: Dockerfile 없이 이미지를 만들어 주지만, 빌드팩 이미지 내려받기가 크고 Mac에서 Gradle을 돌려야 한다. 우리는 "Mac에 설치 금지"라 Dockerfile 안에서 빌드하는 쪽이 맞다.
- **Alpine JRE(`25-jre-alpine`)**: 더 작지만 musl 기반이라 OpenCV Java 바인딩(D-I7 예정)과의 호환이 불확실하다. glibc(Ubuntu) 이미지로 시작하고 D-I7 뒤에 재검토.
- **Dockerfile에서 테스트까지 돌리기**: MySQL이 필요해 `docker build` 안에서는 불가능(빌드 중 네트워크 서비스 접근 불가). CI로 분리.

주의:
- Temurin JRE 이미지에는 `curl`과 비루트 사용자가 없어서(adoptium/containers의 `25/jre/ubuntu/noble/Dockerfile`, 2026-11-27 확인) runtime 단계에서 `apt-get install curl`과 `useradd`를 한다. HEALTHCHECK는 `/actuator/health`(인증 제외 경로, backend-design.md 3절)를 찌른다.
- 빌드 단계 캐시는 `--mount=type=cache,target=/root/.gradle`. 같은 머신에서 두 번째 빌드부터 Gradle 배포판·의존성을 다시 받지 않는다. CI에서는 `type=gha` 캐시를 쓴다.
- 이미지 안에 DB 주소·비밀번호·인증서를 **넣지 않는다.** 전부 실행 시 환경 변수(4절).

## 4. 설정과 비밀값

`application.properties`에는 DB 주소가 없다. 어디서 돌리든 환경 변수로 준다 (Spring의 relaxed binding: `app.toss.user-client` ↔ `APP_TOSS_USER_CLIENT`).

| 환경 변수 | 뜻 | 로컬(compose) | 운영(예정, D-E3) |
| --- | --- | --- | --- |
| `SPRING_DATASOURCE_URL` | JDBC 주소 | `jdbc:mysql://mysql:3306/reading` | RDS 엔드포인트 |
| `SPRING_DATASOURCE_USERNAME` / `_PASSWORD` | DB 계정 | `reading` / `.env` | Parameter Store SecureString |
| `APP_TOSS_USER_CLIENT` | 토스 사용자 식별 구현 `fake`/`real` | `fake` | `real` (mTLS 인증서는 Parameter Store, D-E3) |
| `APP_TOSS_SSL_BUNDLE`, `SPRING_SSL_BUNDLE_PEM_<이름>_KEYSTORE_CERTIFICATE` / `_PRIVATE_KEY` | `real`일 때 mTLS 인증서(PEM) 번들 이름과 파일 경로. 절차는 [toss-connect.md](toss-connect.md) (D-I24) | compose에 주석으로 있음. real일 때 `.env`에 값을 적고 주석을 푼다. 파일은 `./certs` → `/certs:ro` (D-I27) | 인증서 파일은 Parameter Store에서 내려받아 마운트 (D-E3) |
| `APP_BOOK_SEARCH_CLIENT` | 책 검색 `fake`/`real` | `fake` | D-R4 뒤 |
| `APP_PROMPT_GENERATOR` | 질문 생성 `fixed`/`fake`/`llm` | `fixed` | 대표 결정 뒤 |
| `APP_SESSION_CLEANUP_CRON` | 만료 세션 정리 시각 | 기본값(04:30 KST) | 기본값 |
| `JAVA_TOOL_OPTIONS` | JVM 옵션 | `-XX:MaxRAMPercentage=75.0` (이미지 기본) | 인스턴스 크기에 맞춰 조정 |

규칙:
- 로컬 비밀값은 `reading/infra/.env`에만 둔다. 루트 `.gitignore`가 `.env`, `.env.*`를 막는다. 본보기 파일 이름이 `example.env`인 이유: `.env.example`은 그 패턴에 걸려 커밋되지 않는다.
- 문서·compose·CI 파일에 실제 비밀값을 쓰지 않는다. compose의 기본값 `reading`은 로컬 전용이다.
- CI의 MySQL 비밀번호 `reading`은 일회용 서비스 컨테이너용이라 비밀이 아니다.
- 운영 비밀값 보관·교체 절차(Parameter Store, 토스 mTLS 인증서·키)는 D-E3에서 쓴다.

## 5. CI (`.github/workflows/server-ci.yml`)

언제: `reading/server/**` 또는 워크플로 자신이 바뀐 push(main/master)·PR, 수동 실행. 권한은 `contents: read`만.

| job | 하는 일 | 왜 이렇게 |
| --- | --- | --- |
| `test` | `mysql:9.7` 서비스 컨테이너(tmpfs, TCP health) + `actions/setup-java@v6`(temurin 25) + `gradle/actions/setup-gradle@v6` → `./gradlew test` | `server-gradle.sh`와 같은 조건(외부 MySQL을 `SPRING_DATASOURCE_URL`로). 테스트 코드의 `TestcontainersConfiguration`은 URL이 비었을 때만 Testcontainers로 MySQL을 띄우는 대체 경로인데, CI에서도 하네스와 같은 경로를 쓰는 쪽이 결과를 맞추기 쉽다. 실패 시 HTML 보고서를 7일 보관 |
| `image` | `docker/build-push-action@v7`, `push: false` | Dockerfile이 깨지지 않았는지만 본다. 레지스트리 로그인·push가 없어 비밀값이 필요 없다 |

하지 않는 것(의도):
- **ECR push, EC2 배포 없음.** "배포는 대표가 버튼을 눌러야 운영에 나간다"는 기본안에 따라, 배포 워크플로는 D-E3 뒤에 `workflow_dispatch` 전용으로 따로 만든다. 그때 필요한 것: AWS 계정, ECR 저장소, GitHub OIDC 역할(장기 액세스 키 대신). 모두 대표가 만든다.
- 미니앱(`reading/web/`) CI는 이 파일에 넣지 않았다. 앱인토스 콘솔 업로드가 배포라서 서버와 주기가 다르다. 필요하면 `web-ci.yml`로 분리 제안.

액션 버전(2026-11-27 각 저장소 릴리스 페이지에서 최신 메이저 확인): `actions/checkout@v7`, `actions/setup-java@v6`, `gradle/actions/setup-gradle@v6`, `actions/upload-artifact@v7`, `docker/setup-buildx-action@v4`, `docker/build-push-action@v7`.

GitHub Actions 비용: 공개 저장소는 무료, 비공개 저장소는 Free 플랜에 월 2,000분 포함(GitHub 요금 페이지 기준, 2026-11-27 확인 안 함 — D-E3에서 확인). 테스트 job은 캐시가 있을 때 3~5분(추정)이라 월 수십 회 push면 무료 구간 안이다.

## 6. 이번 작업에서 확인한 것과 못 한 것

확인한 것(2026-11-27 04:00):
- `harness/bin/server-gradle.sh test --rerun-tasks` 통과 (Dockerfile·compose·CI 파일을 만든 뒤).
- `server-gradle.sh bootJar`로 Dockerfile build 단계와 같은 명령이 성공, `build/libs/reading-server-0.0.1-SNAPSHOT.jar` 1개(57 MB)만 생긴다 → extract 단계의 `COPY build/libs/*.jar application.jar`가 한 파일에 맞는다.
- `eclipse-temurin:25-jre` 태그가 amd64·arm64로 존재, Spring Boot `jarmode=tools extract --layers` 명령, 액션 최신 메이저 버전.

확인 못 한 것:
- **`docker build`·`docker compose up`은 에이전트 허용 명령이 아니라 직접 돌리지 못했다.** Dockerfile의 extract·runtime 단계(apt-get, useradd, 레이어 복사, HEALTHCHECK)와 compose 전체는 문서·공식 예시로만 맞췄다. 대표가 2절 명령을 한 번 돌려 보고 결과를 알려 주면 닫힌다. (하네스 허용 목록에 `docker build`·`docker compose`를 넣을지는 inbox 제안 후보)
- GitHub Actions는 저장소를 GitHub에 올리기 전이라 실행하지 못했다 (`git push` 금지).
- 이미지 크기(추정 JRE ≈ 90 MB + 의존성 ≈ 55 MB + curl ≈ 5 MB → 150 MB 안팎)는 실측 전.

## 7. 대표가 정할 것

1. 2절 `docker compose up --build`를 한 번 돌려 결과(성공 여부, 걸린 시간, 이미지 크기 `docker images reading-server`)를 알려 주기.
2. 저장소를 GitHub에 올릴지, 올리면 공개/비공개(CI 무료 분수에 영향).
3. 미니앱 CI(`web-ci.yml`)를 따로 둘지.

## 8. 다음: D-E3에서 이어 쓸 것

- AWS 서울 구성: EC2 종류·ARM 여부, RDS MySQL 9.7 지원 여부(미지원이면 대안), 리버스 프록시 + 인증서, Parameter Store, CloudWatch, Budgets.
- 사용자 100 / 1,000 / 10,000명 월 비용표(계산 과정·가격 출처·무료 구간 끝).
- 토스 서버 간 통신 mTLS 인증서 발급·보관·교체 절차(개발자센터 근거 URL·확인 날짜).
- 개인정보 보관 리전, 백업 7일, 삭제 요청 시 백업에서 사라지는 시점.
- 장애 시 대표가 자는 동안 무엇이 멈추고 무엇이 버티는지.
- 배포 워크플로(`workflow_dispatch`, ECR push, EC2 교체)와 GitHub OIDC 역할.
