#!/bin/bash
# launchd가 호출하는 진입점. 로그인 셸 환경(PATH, 인증)을 불러온 뒤 실행기를 돌린다.
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

# 장기 인증 토큰 (`claude setup-token`으로 발급). 로그인 세션은 며칠 만에 만료돼
# 2026-11-11~18에 16회가 인증 실패했다. 토큰 파일은 저장소 밖에 두고 커밋하지 않는다.
TOKEN_FILE="$HOME/.config/fold8/claude-oauth-token"
if [ -r "$TOKEN_FILE" ]; then
  CLAUDE_CODE_OAUTH_TOKEN="$(tr -d '[:space:]' < "$TOKEN_FILE")"
  export CLAUDE_CODE_OAUTH_TOKEN
fi

# 무인 실행에서 서브에이전트를 백그라운드로 띄우면 결과를 기다리지 않고 사이클이 끝난다 (2026-11-21 03:15).
export CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1

cd "$(dirname "$0")" || exit 1
exec /opt/homebrew/bin/python3 -E -s run_cycle.py "$@"
