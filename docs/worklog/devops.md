# devops 작업 기록

## 2026-11-27 04:00 · D-I6

- **목표**: 로컬 실행(compose), 서버 컨테이너 이미지(Dockerfile), 서버 CI 파일을 만들고 실행 방법을 `reading/tech/infra.md`에 적는다
- **한 일과 결정**: `reading/infra/`·`.github/`·`infra.md`가 모두 없어서 새로 만들었다(`reading/infra/docker-compose.yml`, `reading/infra/example.env`, `reading/server/Dockerfile`, `reading/server/.dockerignore`, `.github/workflows/server-ci.yml`, `reading/tech/infra.md`). Dockerfile은 build(`eclipse-temurin:25-jdk`, 하네스와 같은 이미지) → extract(Spring Boot 공식 `jarmode=tools extract --layers`) → runtime(`eclipse-temurin:25-jre`, amd64·arm64 확인, 비루트 `app`) 3단계. 버린 안: 빌드팩(Mac에서 Gradle 필요), Alpine JRE(OpenCV 바인딩 호환 불확실). CI는 테스트 코드의 Testcontainers 대체 경로 대신 하네스와 같은 "MySQL 9.7 서비스 컨테이너 + SPRING_DATASOURCE_URL"로 맞췄고, 이미지 job은 `push: false`. ECR·배포 워크플로는 D-E3 뒤 `workflow_dispatch` 전용으로 미뤘다
- **문제와 해결**: Temurin JRE 이미지에 curl·비루트 사용자가 없어(adoptium Dockerfile 확인) runtime 단계에서 apt로 curl을 넣고 useradd 했다. `.env.example`은 루트 `.gitignore`의 `.env.*`에 걸려 커밋이 안 되므로 본보기 이름을 `example.env`로 했다. 첫 `server-gradle.sh test`는 UP-TO-DATE로 캐시만 지나가서 `--rerun-tasks`로 다시 돌렸다: 86개 통과, 실패 0. `bootJar`도 돌려 jar가 1개만 생기는 것(extract 단계 COPY 글롭 전제)을 확인했다
- **바로잡은 실수**: `docker/setup-buildx-action`을 v3로 적었다가 릴리스 페이지 확인 뒤 v4로 고쳤다
- **확인 못 한 것**: `docker build`·`docker compose up`은 허용 명령이 아니라 거부됐다(1회 시도). Dockerfile의 extract·runtime 단계와 compose 전체는 문서·공식 예시로만 맞췼고 실제 빌드·기동은 대표가 돌려 봐야 한다. GitHub Actions도 push 전이라 미실행. 이미지 크기는 추정(150 MB 안팎). GitHub Actions 무료 분수는 미확인(D-E3)
- **인계**: 리뷰어는 Dockerfile의 레이어 복사 4줄·HEALTHCHECK 경로(`/actuator/health`)와 compose healthcheck의 `$$MYSQL_PASSWORD` 이스케이프를 중점으로. 대표가 `docker compose -f reading/infra/docker-compose.yml up --build` 결과를 알려 주면 infra.md 6절을 닫는다. D-E3는 infra.md 8절 목차대로 이어 쓴다

## 2026-11-27 10:00 · D-I27

- **목표**: compose server 서비스에 토스 mTLS 인증서 볼륨(`./certs:/certs:ro`)과 real 설정용 환경 변수 예시를 넣고, infra.md·toss-connect.md를 맞춘다
- **한 일과 결정**: `docker-compose.yml` server에 `volumes: ./certs:/certs:ro` 추가, `APP_TOSS_SSL_BUNDLE`·`SPRING_SSL_BUNDLE_PEM_TOSS_KEYSTORE_*` 세 줄은 **주석**으로 두었다 — compose의 `.env`는 `${…}` 치환에만 쓰이고 컨테이너에 자동 전달되지 않아 `environment`에 적어야 하는데, fake일 때 빈 값으로 넘기면 Spring이 빈 PEM 번들을 만들려 해 기동이 깨질 수 있어서다(버린 안: `${VAR:-}` 빈 기본값으로 항상 전달). `reading/infra/certs/.gitkeep`을 만들고 `.gitignore`를 `reading/infra/certs/` → `reading/infra/certs/*` + `!…/.gitkeep`으로 바꿨다(폴더 통째 무시면 .gitkeep도 커밋되지 않음). toss-connect.md 2.1(4)·2.2를 "compose 주석 풀기" 포함 4단계로 고치고, infra.md 1절 파일표·2절 구성 결정·4절 환경 변수표에 같은 내용을 적었다. example.env에도 compose 주석을 풀어야 한다는 안내를 넣었다
- **문제와 해결**: `git check-ignore`가 허용 목록에 없어 거부됨 → `git status --untracked-files=all`로 `.gitkeep`이 untracked(=무시되지 않음)로 보이는 것만 확인
- **바로잡은 실수**: 없음
- **확인 못 한 것**: `docker compose up`은 허용 명령이 아니라 fake 기동·real 기동 모두 실제로 돌리지 못했다(D-I25와 같은 상태). 빈 값 PEM 번들이 실제로 기동을 깨는지는 추정. Linux 호스트에서 비루트 uid 10001이 키 파일을 읽을 수 있는지(권한)는 추정으로 2.2절에 적었다. `*.key`가 certs/ 안에서 무시되는지는 더미 파일을 만들지 않아 미확인
- **검증**: 서버 코드 변경 없음 → `server-gradle.sh test` 생략
- **인계**: 대표가 인증서를 받으면 toss-connect.md 2.2절 1~4번 순서대로. D-E3(운영)에서 Parameter Store → 파일 → 같은 환경 변수로 잇는다
