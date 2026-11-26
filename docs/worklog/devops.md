# devops 작업 기록

## 2026-11-27 04:00 · D-I6

- **목표**: 로컬 실행(compose), 서버 컨테이너 이미지(Dockerfile), 서버 CI 파일을 만들고 실행 방법을 `reading/tech/infra.md`에 적는다
- **한 일과 결정**: `reading/infra/`·`.github/`·`infra.md`가 모두 없어서 새로 만들었다(`reading/infra/docker-compose.yml`, `reading/infra/example.env`, `reading/server/Dockerfile`, `reading/server/.dockerignore`, `.github/workflows/server-ci.yml`, `reading/tech/infra.md`). Dockerfile은 build(`eclipse-temurin:25-jdk`, 하네스와 같은 이미지) → extract(Spring Boot 공식 `jarmode=tools extract --layers`) → runtime(`eclipse-temurin:25-jre`, amd64·arm64 확인, 비루트 `app`) 3단계. 버린 안: 빌드팩(Mac에서 Gradle 필요), Alpine JRE(OpenCV 바인딩 호환 불확실). CI는 테스트 코드의 Testcontainers 대체 경로 대신 하네스와 같은 "MySQL 9.7 서비스 컨테이너 + SPRING_DATASOURCE_URL"로 맞췄고, 이미지 job은 `push: false`. ECR·배포 워크플로는 D-E3 뒤 `workflow_dispatch` 전용으로 미뤘다
- **문제와 해결**: Temurin JRE 이미지에 curl·비루트 사용자가 없어(adoptium Dockerfile 확인) runtime 단계에서 apt로 curl을 넣고 useradd 했다. `.env.example`은 루트 `.gitignore`의 `.env.*`에 걸려 커밋이 안 되므로 본보기 이름을 `example.env`로 했다. 첫 `server-gradle.sh test`는 UP-TO-DATE로 캐시만 지나가서 `--rerun-tasks`로 다시 돌렸다: 86개 통과, 실패 0. `bootJar`도 돌려 jar가 1개만 생기는 것(extract 단계 COPY 글롭 전제)을 확인했다
- **바로잡은 실수**: `docker/setup-buildx-action`을 v3로 적었다가 릴리스 페이지 확인 뒤 v4로 고쳤다
- **확인 못 한 것**: `docker build`·`docker compose up`은 허용 명령이 아니라 거부됐다(1회 시도). Dockerfile의 extract·runtime 단계와 compose 전체는 문서·공식 예시로만 맞췼고 실제 빌드·기동은 대표가 돌려 봐야 한다. GitHub Actions도 push 전이라 미실행. 이미지 크기는 추정(150 MB 안팎). GitHub Actions 무료 분수는 미확인(D-E3)
- **인계**: 리뷰어는 Dockerfile의 레이어 복사 4줄·HEALTHCHECK 경로(`/actuator/health`)와 compose healthcheck의 `$$MYSQL_PASSWORD` 이스케이프를 중점으로. 대표가 `docker compose -f reading/infra/docker-compose.yml up --build` 결과를 알려 주면 infra.md 6절을 닫는다. D-E3는 infra.md 8절 목차대로 이어 쓴다
