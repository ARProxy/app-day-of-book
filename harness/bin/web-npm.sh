#!/bin/bash
# 미니앱(reading/web)의 npm 작업을 컨테이너 안에서 돌린다. Mac의 Node를 쓰지 않는다 (2026-11-23 대표 결정).
# 사용: harness/bin/web-npm.sh <install|ci|run|test|view|ls|outdated|create vite@...> [인자...]
set -euo pipefail

ROOT=/Users/dong/fold8-worker/appintoss
NODE_IMAGE=node:24-alpine

case "${1:-}" in
  install|ci|run|test|view|ls|outdated) ;;
  create) [[ "${2:-}" == vite@* ]] || { echo "create는 vite만 허용한다"; exit 2; } ;;
  *) echo "허용하지 않는 npm 명령: ${1:-없음}"; exit 2 ;;
esac

mkdir -p "$ROOT/reading/web"
docker run --rm \
  -v "$ROOT/reading/web:/app" -w /app \
  -v fold8-npm-cache:/root/.npm \
  "$NODE_IMAGE" npm "$@"
