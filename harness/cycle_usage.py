"""사이클 한 번의 토큰 사용량을 서브에이전트까지 합산한다.

`claude -p` 결과의 usage는 메인(오케스트레이터) 대화만 센다. PM·리서처·비평가 같은
서브에이전트는 세션 폴더 아래 `subagents/`에 따로 기록되므로 여기서 함께 읽는다.
같은 응답이 내용 블록마다 여러 줄로 기록되므로 메시지 id로 중복을 없앤다.

사용법:
  python3 -E -s cycle_usage.py <session_id> [...]   세션별 역할 분해표 출력
"""
import json
import sys
from pathlib import Path

from analyze_usage import weighted

PROJECTS = Path.home() / ".claude" / "projects"
HARNESS_PROJECT_DIR = PROJECTS / f"-{str(Path(__file__).resolve().parent.parent).strip('/').replace('/', '-')}"
TOKEN_KEYS = ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens")


def _read_usage(path: Path) -> dict:
    seen: set[str] = set()
    total = {k: 0 for k in TOKEN_KEYS} | {"weighted": 0.0, "web_search": 0, "web_fetch": 0, "calls": 0, "models": set()}
    for line in path.read_text().splitlines():
        try:
            message = json.loads(line).get("message") or {}
        except json.JSONDecodeError:
            continue
        usage = message.get("usage")
        if not usage or message.get("id") in seen:
            continue
        seen.add(message.get("id"))
        for k in TOKEN_KEYS:
            total[k] += usage.get(k) or 0
        total["weighted"] += weighted(usage)
        tools = usage.get("server_tool_use") or {}
        total["web_search"] += tools.get("web_search_requests") or 0
        total["web_fetch"] += tools.get("web_fetch_requests") or 0
        total["calls"] += 1
        total["models"].add(message.get("model", "unknown"))
    return total


def session_usage(session_id: str) -> dict:
    """{"orchestrator": {...}, "pm": {...}, ..., "total": {...}} 형태로 돌려준다."""
    by_role: dict[str, dict] = {}
    main = HARNESS_PROJECT_DIR / f"{session_id}.jsonl"
    if main.exists():
        by_role["orchestrator"] = _read_usage(main)
    for path in sorted((HARNESS_PROJECT_DIR / session_id / "subagents").glob("*.jsonl")):
        meta_path = path.with_suffix(".meta.json")
        role = json.loads(meta_path.read_text()).get("agentType", "unknown") if meta_path.exists() else "unknown"
        usage = _read_usage(path)
        if role in by_role:
            for k, v in usage.items():
                by_role[role][k] = by_role[role][k] | v if k == "models" else by_role[role][k] + v
        else:
            by_role[role] = usage
    total = {k: sum(r[k] for r in by_role.values()) for k in next(iter(by_role.values()), {}) if k != "models"}
    total["models"] = set().union(*(r["models"] for r in by_role.values())) if by_role else set()
    return {**by_role, "total": total}


def _fmt(n: float) -> str:
    return f"{n / 1000:,.0f}K"


def main() -> None:
    for session_id in sys.argv[1:]:
        usage = session_usage(session_id)
        total_weighted = usage["total"].get("weighted", 0) or 1
        print(f"\n세션 {session_id}")
        print(f"{'역할':<14}{'호출':>5}{'입력':>9}{'캐시생성':>10}{'캐시읽기':>10}{'출력':>8}{'가중':>9}{'비중':>7}{'검색':>5}{'열람':>5}")
        for role, u in usage.items():
            print(f"{role:<14}{u['calls']:>5}{_fmt(u['input_tokens']):>9}{_fmt(u['cache_creation_input_tokens']):>10}"
                  f"{_fmt(u['cache_read_input_tokens']):>10}{_fmt(u['output_tokens']):>8}{_fmt(u['weighted']):>9}"
                  f"{u['weighted'] / total_weighted:>7.0%}{u['web_search']:>5}{u['web_fetch']:>5}  {','.join(sorted(u['models']))}")


if __name__ == "__main__":
    main()
