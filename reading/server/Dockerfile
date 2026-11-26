# syntax=docker/dockerfile:1
# 독서 앱 서버 컨테이너 이미지 (reading/tech/infra.md 3절).
# 세 단계: build(JDK 25로 bootJar) → extract(레이어 분리) → runtime(JRE 25, 비루트).
# 빌드 (저장소 루트에서):  docker build -t reading-server:local reading/server
# Mac에 JDK·Gradle을 설치하지 않는다 (2026-11-23 대표 결정). 모든 빌드는 이 이미지 안에서 일어난다.

# ---------- 1. build: 소스 → 실행 가능한 jar ----------
FROM eclipse-temurin:25-jdk AS build
WORKDIR /src

# 빌드 스크립트와 래퍼를 먼저 복사해 소스만 바뀌었을 때 이 레이어가 캐시되게 한다.
COPY gradlew settings.gradle.kts build.gradle.kts ./
COPY gradle/ gradle/
COPY src/ src/

# 테스트는 MySQL이 필요해 이미지 빌드에서는 건너뛴다. 테스트는 CI(.github/workflows/server-ci.yml)와
# harness/bin/server-gradle.sh test가 맡는다.
# --mount=type=cache: Gradle 배포판·의존성을 빌드 사이에 재사용 (BuildKit, Docker 23+ 기본).
RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew --no-daemon --console=plain bootJar -x test

# ---------- 2. extract: jar를 레이어로 나눈다 ----------
# 의존성(자주 안 바뀜)과 애플리케이션 코드(자주 바뀜)를 다른 이미지 레이어에 두어
# 코드만 고쳤을 때 ECR·EC2가 받는 양을 줄인다. 명령은 Spring Boot 공식 문서의 것이다
# (https://docs.spring.io/spring-boot/reference/packaging/container-images/dockerfiles.html, 2026-11-27 확인).
FROM eclipse-temurin:25-jre AS extract
WORKDIR /extract
COPY --from=build /src/build/libs/*.jar application.jar
RUN java -Djarmode=tools -jar application.jar extract --layers --destination extracted

# ---------- 3. runtime: 실제로 도는 이미지 ----------
FROM eclipse-temurin:25-jre
WORKDIR /application

# eclipse-temurin JRE 이미지(ubuntu:24.04)에는 curl도 비루트 사용자도 없다 (adoptium/containers Dockerfile, 2026-11-27 확인).
# - curl: HEALTHCHECK가 /actuator/health를 찌르는 데 쓴다.
# - app 사용자: 컨테이너가 뚫려도 루트 권한을 주지 않는다.
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin app

COPY --from=extract --chown=app:app /extract/extracted/dependencies/ ./
COPY --from=extract --chown=app:app /extract/extracted/spring-boot-loader/ ./
COPY --from=extract --chown=app:app /extract/extracted/snapshot-dependencies/ ./
COPY --from=extract --chown=app:app /extract/extracted/application/ ./

USER app

# 컨테이너 메모리 한도의 75%까지 힙으로 쓴다 (EC2 작은 인스턴스에서 OOM-kill 방지). 필요하면 실행 시 덮어쓴다.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75.0" \
    SERVER_PORT=8080
EXPOSE 8080

# 서버는 Flyway 마이그레이션을 끝내고 떠야 하므로 시작 유예(start-period)를 넉넉히 둔다.
HEALTHCHECK --interval=30s --timeout=3s --start-period=60s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${SERVER_PORT}/actuator/health" || exit 1

# DB 접속 정보는 이미지에 넣지 않고 실행 시 환경 변수로 받는다:
#   SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, SPRING_DATASOURCE_PASSWORD (reading/tech/infra.md 4절)
ENTRYPOINT ["java", "-jar", "application.jar"]
