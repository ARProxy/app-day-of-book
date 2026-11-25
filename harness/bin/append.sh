#!/bin/bash
# 작업 기록·보고서 파일 끝에 표준 입력을 덧붙인다. 덮어쓰지 않는다.
# 2026-11-25: PM이 Write로 docs/worklog/pm.md를 통째로 다시 써서 앞 항목이 두 번 지워졌다 (11-24 16:00, 11-25 06:00).
# 사용: harness/bin/append.sh docs/worklog/<역할>.md <<'EOF'
#       ## 2026-11-25 16:00 · D-I5b
#       ...
#       EOF
set -euo pipefail

ROOT=/Users/dong/fold8-worker/appintoss
ROLES="orchestrator pm researcher critic reviewer backend frontend devops designer"

rel="${1:-}"
rel="${rel#"$ROOT/"}"
[[ "$rel" != *..* && "$rel" != docs/*/*/* ]] || { echo "경로에 ..나 하위 폴더를 쓸 수 없다: $rel"; exit 2; }
case "$rel" in
  docs/worklog/*.md)
    role="$(basename "$rel" .md)"
    [[ " $ROLES " == *" $role "* ]] || { echo "모르는 역할: $role"; exit 2; }
    ;;
  docs/reports/20[0-9][0-9]-[01][0-9]-[0-3][0-9].md) ;;
  *) echo "덧붙일 수 있는 곳은 docs/worklog/<역할>.md, docs/reports/YYYY-MM-DD.md뿐이다: ${1:-없음}"; exit 2 ;;
esac

text="$(cat)"
[[ -n "${text//[[:space:]]/}" ]] || { echo "덧붙일 내용이 비어 있다"; exit 2; }

target="$ROOT/$rel"
if [[ ! -s "$target" && "$rel" == docs/worklog/* ]]; then
  printf '# %s 작업 기록\n' "$role" > "$target"
fi
# 파일이 줄바꿈 없이 끝났으면 한 줄 띄우고, 항목 사이에 빈 줄 하나를 둔다.
[[ -s "$target" && -n "$(tail -c 1 "$target")" ]] && printf '\n' >> "$target"
printf '\n%s\n' "$text" >> "$target"
echo "덧붙임: $rel (+$(printf '%s\n' "$text" | wc -l | tr -d ' ')줄)"
