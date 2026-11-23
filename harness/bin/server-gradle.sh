#!/bin/bash
# 서버(reading/server)의 Gradle 작업을 컨테이너 안에서 돌린다. Mac에는 JDK·Gradle을 설치하지 않는다 (2026-11-23 대표 결정).
# 테스트용 MySQL 9.7도 매번 새 컨테이너로 띄우고 끝나면 지운다.
# 사용: harness/bin/server-gradle.sh [gradle 인자...]   (기본: test)
set -euo pipefail

ROOT=/Users/dong/fold8-worker/appintoss
NET=fold8-test-net
DB=fold8-test-mysql
JDK_IMAGE=eclipse-temurin:25-jdk
DB_IMAGE=mysql:9.7

docker network inspect "$NET" >/dev/null 2>&1 || docker network create "$NET" >/dev/null
docker rm -f "$DB" >/dev/null 2>&1 || true
trap 'docker rm -f "$DB" >/dev/null 2>&1 || true' EXIT

docker run -d --rm --name "$DB" --network "$NET" --tmpfs /var/lib/mysql \
  -e MYSQL_DATABASE=reading -e MYSQL_USER=reading -e MYSQL_PASSWORD=reading -e MYSQL_ROOT_PASSWORD=reading \
  "$DB_IMAGE" >/dev/null

# 초기화용 임시 서버는 TCP를 열지 않으므로, TCP로 응답하면 진짜 서버가 뜬 것이다.
for _ in $(seq 1 90); do
  if docker exec "$DB" mysqladmin ping -h 127.0.0.1 -ureading -preading --silent >/dev/null 2>&1; then break; fi
  sleep 1
done

args=("$@")
[ ${#args[@]} -eq 0 ] && args=(test)

docker run --rm --network "$NET" \
  -v "$ROOT/reading/server:/work" -w /work \
  -v fold8-gradle-home:/root/.gradle \
  -e GRADLE_OPTS=-Dorg.gradle.daemon=false \
  -e SPRING_DATASOURCE_URL="jdbc:mysql://$DB:3306/reading" \
  -e SPRING_DATASOURCE_USERNAME=reading -e SPRING_DATASOURCE_PASSWORD=reading \
  "$JDK_IMAGE" ./gradlew "${args[@]}" --console=plain
