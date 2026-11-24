#!/bin/bash
# 구현 작업의 코드 리뷰를 Codex로 한다 (2026-11-24 대표 결정: 리뷰어는 Codex, 컨테이너에서, 코드 리뷰만).
# 1) 검증 명령을 컨테이너로 직접 돌려 로그를 남기고 2) 이번 변경분을 모은 뒤 3) Codex 컨테이너가 저장소를 읽기 전용으로 보고 판정한다.
# 사용: codex-review.sh <docs/reviews/...-request.md 절대 경로> <server|web|both>
# 결과: 같은 이름의 -result.md (첫 줄이 "판정: 승인" 또는 "판정: 반려")
set -uo pipefail

ROOT=/Users/dong/fold8-worker/appintoss
IMAGE=fold8-codex:0.166.0
REQ="${1:-}"
TARGET="${2:-server}"

[[ "$REQ" == "$ROOT/docs/reviews/"*-request.md && -f "$REQ" ]] || { echo "요청 파일은 $ROOT/docs/reviews/*-request.md 여야 한다"; exit 2; }
[[ "$TARGET" =~ ^(server|web|both)$ ]] || { echo "대상은 server, web, both 중 하나"; exit 2; }

# 로그인 전이면 검증 명령을 돌리기 전에 바로 끝낸다 (대체 리뷰어가 같은 검증을 다시 돌리므로 시간 낭비를 막는다).
if ! docker run --rm -v fold8-codex-home:/codex-home "$IMAGE" codex login status 2>/dev/null | grep -q "Logged in"; then
  echo "Codex 로그인 전이라 리뷰를 건너뛴다. 대표가 로그인하면 쓴다:"
  echo "  docker run -it --rm -v fold8-codex-home:/codex-home $IMAGE codex login --device-auth"
  exit 3
fi

BASE="${REQ%-request.md}"
NAME="$(basename "$BASE")"
LOG="$BASE-test.log"
FILES="$BASE-files.txt"
DIFF="$BASE-diff.patch"
OUT="$BASE-result.md"

run_check() {  # 설명, 명령...
  echo "### $1" >> "$LOG"
  shift
  if "$@" >> "$LOG" 2>&1; then echo "결과: 성공" >> "$LOG"; else echo "결과: 실패 (종료 코드 $?)" >> "$LOG"; fi
  echo >> "$LOG"
}

: > "$LOG"
if [[ "$TARGET" != web ]]; then
  run_check "server-gradle.sh test --rerun-tasks" "$ROOT/harness/bin/server-gradle.sh" test --rerun-tasks
fi
if [[ "$TARGET" != server ]]; then
  run_check "web-npm.sh run build" "$ROOT/harness/bin/web-npm.sh" run build
  if grep -q '"test"' "$ROOT/reading/web/package.json" 2>/dev/null; then
    run_check "web-npm.sh test" "$ROOT/harness/bin/web-npm.sh" test
  fi
fi

git -C "$ROOT" status --porcelain > "$FILES"
git -C "$ROOT" diff HEAD > "$DIFF"

PROMPT="$(cat "$ROOT/harness/prompts/codex-review.md")

이번 리뷰 자료 (모두 /repo 아래, 읽기 전용):
- 요청: /repo/docs/reviews/$NAME-request.md
- 검증 명령 로그: /repo/docs/reviews/$NAME-test.log
- 변경 파일 목록(git status): /repo/docs/reviews/$NAME-files.txt
- 추적 중인 파일의 변경 diff: /repo/docs/reviews/$NAME-diff.patch (새 파일은 목록의 ?? 줄을 보고 직접 연다)"

# 저장소는 읽기 전용으로 붙이므로 Codex 자체 샌드박스 대신 컨테이너를 경계로 쓴다.
docker run --rm \
  -v "$ROOT:/repo:ro" \
  -v "$ROOT/docs/reviews:/out" \
  -v fold8-codex-home:/codex-home \
  "$IMAGE" codex exec --dangerously-bypass-approvals-and-sandbox --skip-git-repo-check -C /repo \
  -o "/out/$NAME-result.md" "$PROMPT" > "$BASE-codex.log" 2>&1
status=$?

if [[ $status -ne 0 || ! -s "$OUT" ]]; then
  echo "Codex 리뷰 실패 (종료 코드 $status). 로그: $BASE-codex.log"
  tail -5 "$BASE-codex.log"
  exit 3
fi
echo "$OUT"
head -1 "$OUT"
