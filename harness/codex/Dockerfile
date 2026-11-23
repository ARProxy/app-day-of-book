# 코드 리뷰용 Codex 실행 환경 (2026-11-24 대표 결정: 리뷰어는 Codex, 컨테이너에서, 코드 리뷰만).
# 빌드: docker build -t fold8-codex:0.166.0 harness/codex
FROM node:24-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates bash ripgrep \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g @openai/codex@0.166.0 \
 && git config --system safe.directory '*'

# 로그인 정보는 Mac과 따로, Docker 볼륨(fold8-codex-home)에 둔다. Mac의 ~/.codex는 연결하지 않는다.
ENV CODEX_HOME=/codex-home
WORKDIR /repo
