"""사이클 한 번의 에이전트 작업 기록을 사람이 읽는 일지로 바꾼다.

Claude 세션 기록(메인 + subagents/)에서 에이전트별로 받은 지시, 작업하며 남긴 설명, 실행한 도구, 최종 보고를
시간순으로 뽑아 `docs/traces/YYYY-MM-DD-HHMM.md`에 쓴다. 모델 내부 사고(thinking)는 기록에 내용이 저장되지 않아 싣지 않는다.

사용법:
  python3 -E -s trace_cycle.py                  ledger의 모든 사이클 중 일지가 없는 것을 만든다
  python3 -E -s trace_cycle.py <session_id>     해당 세션만 (일지 파일 이름은 ledger의 시작 시각)
"""
import json
import sys
from datetime import datetime
from pathlib import Path

from cycle_usage import HARNESS_PROJECT_DIR

HARNESS = Path(__file__).resolve().parent
ROOT = HARNESS.parent
TRACES = ROOT / "docs" / "traces"
LEDGER = HARNESS / "usage" / "ledger.jsonl"
ROLE_NAMES = {
    "orchestrator": "오케스트레이터", "pm": "PM", "researcher": "리서처", "critic": "비평가", "reviewer": "리뷰어",
    "backend": "서버 개발자", "frontend": "프론트엔드", "devops": "데브옵스", "designer": "디자이너",
}
PROMPT_LIMIT = 2500
REPORT_LIMIT = 6000


def _short_path(p: str) -> str:
    return p.replace(str(ROOT) + "/", "")


def _tool_line(block: dict) -> tuple[str, str]:
    """도구 호출을 (묶음 키, 한 줄 설명)으로 줄인다. 같은 키가 이어지면 한 줄로 묶는다."""
    name = block.get("name", "")
    inp = block.get("input") or {}
    if name in ("Read", "Write", "Edit"):
        return name, _short_path(inp.get("file_path", ""))
    if name == "Bash":
        return "Bash-" + str(id(block)), "명령: `" + _short_path(str(inp.get("command", "")))[:200] + "`"
    if name in ("Grep", "Glob"):
        return name, f"`{inp.get('pattern', '')}`"
    if name == "WebSearch":
        return "WebSearch", f"\"{inp.get('query', '')}\""
    if name == "WebFetch":
        return "WebFetch", inp.get("url", "")
    if name in ("Agent", "Task"):
        return "Agent-" + str(id(block)), f"에이전트 호출: {inp.get('subagent_type', '?')} — {inp.get('description', '')}"
    return name + str(id(block)), name


LABELS = {"Read": "읽음", "Write": "새로 씀", "Edit": "고침", "Grep": "검색", "Glob": "파일 찾기", "WebSearch": "웹 검색", "WebFetch": "웹 페이지 열람"}


def _read_agent(path: Path) -> dict:
    """한 대화 기록에서 지시, 설명·도구 순서, 최종 보고를 뽑는다.

    기록은 응답의 블록 하나를 한 줄(type=assistant)로 남기고, API 요청 사본(api-request-*)도 함께 남긴다.
    요청 사본은 이전 대화를 되풀이하므로 건너뛰고, 같은 줄이 다시 기록된 경우는 uuid로 걸러 낸다.
    """
    seen: set[str] = set()
    prompt, events, first_ts, last_text = None, [], None, ""
    for line in path.read_text().splitlines():
        try:
            rec = json.loads(line)
        except json.JSONDecodeError:
            continue
        msg = rec.get("message") or {}
        content = msg.get("content")
        first_ts = first_ts or rec.get("timestamp")
        if rec.get("type") == "user" and prompt is None:
            if isinstance(content, str):
                prompt = content
            elif isinstance(content, list):
                prompt = "\n".join(b.get("text", "") for b in content if b.get("type") == "text") or None
            continue
        if rec.get("type") != "assistant" or not isinstance(content, list):
            continue
        if rec.get("uuid") in seen:
            continue
        seen.add(rec.get("uuid"))
        for block in content:
            if block.get("type") == "text" and block.get("text", "").strip():
                events.append(("text", block["text"].strip()))
                last_text = block["text"].strip()
            elif block.get("type") == "tool_use":
                events.append(("tool", _tool_line(block)))
    return {"prompt": prompt or "", "events": events, "first_ts": first_ts or "", "report": last_text}


def _render_events(events: list) -> list[str]:
    out, group_key, group_items = [], None, []

    def flush():
        if group_key is None:
            return
        base = group_key if group_key in LABELS else None
        if base:
            items = list(dict.fromkeys(group_items))
            out.append(f"- {LABELS[base]} {len(items)}건: " + ", ".join(f"`{x}`" if base in ('Read', 'Write', 'Edit') else x for x in items[:12])
                       + (" …" if len(items) > 12 else ""))
        else:
            out.extend(f"- {x}" for x in group_items)

    for kind, value in events[:-1] if events and events[-1][0] == "text" else events:
        if kind == "text":
            flush(); group_key, group_items = None, []
            quoted = "\n".join("> " + l for l in (value[:600] + ("…" if len(value) > 600 else "")).splitlines())
            out.append("\n" + quoted + "\n")
        else:
            k, line = value
            if k != group_key:
                flush(); group_key, group_items = k, []
            group_items.append(line)
    flush()
    return out


def render(session_id: str, title: str) -> str:
    agents = []
    main = HARNESS_PROJECT_DIR / f"{session_id}.jsonl"
    if main.exists():
        agents.append(("orchestrator", _read_agent(main)))
    for path in sorted((HARNESS_PROJECT_DIR / session_id / "subagents").glob("*.jsonl")):
        meta = path.with_suffix(".meta.json")
        role = json.loads(meta.read_text()).get("agentType", "unknown") if meta.exists() else "unknown"
        agents.append((role, _read_agent(path)))
    orchestrator = agents[:1]
    subs = sorted(agents[1:], key=lambda a: a[1]["first_ts"])
    lines = [f"# 작업 일지 {title}", "",
             f"- 세션: `{session_id}`",
             "- 에이전트마다 받은 지시, 작업하며 남긴 설명(인용), 실행한 도구, 최종 보고를 시간순으로 적었다.",
             "- 모델 내부 사고(thinking)는 기록에 내용이 저장되지 않아 싣지 않는다.", ""]
    for n, (role, a) in enumerate(orchestrator + subs, start=1):
        ts = a["first_ts"][11:16] if a["first_ts"] else ""
        name = ROLE_NAMES.get(role, role)
        lines += [f"## {n}. {name} ({ts} UTC 시작)", ""]
        if role != "orchestrator":
            prompt = a["prompt"][:PROMPT_LIMIT] + ("…" if len(a["prompt"]) > PROMPT_LIMIT else "")
            lines += ["### 받은 지시", "", "```text", prompt, "```", ""]
        lines += ["### 진행", ""] + _render_events(a["events"]) + [""]
        report = a["report"][:REPORT_LIMIT] + ("…" if len(a["report"]) > REPORT_LIMIT else "")
        # 보고 안의 제목(#)이 일지의 목차를 흐트러뜨리지 않게 굵은 글씨로 바꾼다.
        report = "\n".join(f"**{l.lstrip('#').strip()}**" if l.startswith("#") else l for l in report.splitlines())
        lines += ["### 최종 보고", "", report, ""]
    return "\n".join(lines)


def _ledger() -> list[dict]:
    if not LEDGER.exists():
        return []
    return [json.loads(l) for l in LEDGER.read_text().splitlines() if l.strip()]


def write_trace(session_id: str, start_iso: str) -> Path:
    t = datetime.fromisoformat(start_iso)
    TRACES.mkdir(parents=True, exist_ok=True)
    path = TRACES / f"{t.strftime('%Y-%m-%d-%H%M')}.md"
    path.write_text(render(session_id, t.strftime("%Y-%m-%d %H:%M")))
    return path


def main() -> None:
    entries = [e for e in _ledger() if e.get("session_id")]
    if len(sys.argv) > 1:
        entries = [e for e in entries if e["session_id"] in sys.argv[1:]]
    for e in entries:
        t = datetime.fromisoformat(e["start"])
        path = TRACES / f"{t.strftime('%Y-%m-%d-%H%M')}.md"
        if path.exists() and len(sys.argv) == 1:
            continue
        if not (HARNESS_PROJECT_DIR / f"{e['session_id']}.jsonl").exists():
            continue
        print(write_trace(e["session_id"], e["start"]))


if __name__ == "__main__":
    main()
