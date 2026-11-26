"""야간 배치 실행기. launchd가 config.json의 slots 시각마다 호출한다.

한 번 호출되면:
1. 실행 조건을 확인한다 (PAUSE 파일, 실행 시간대, 오늘 실행 횟수, 한도 초과, 사용자 사용 중).
2. 그날 첫 실행이면 사용량을 분석하고 하루 사이클 수를 조정한다.
3. claude -p로 사이클 하나를 실행한다 (prompts/cycle.md).
4. 결과와 사용량을 usage/ledger.jsonl에 기록하고 변경 사항을 커밋한다.
5. 실패하면 보고서에 실패 섹션을 남기고 macOS 알림을 띄운다 (아침에 대표가 바로 알 수 있게).

옵션:
  --force       시간대와 횟수 제한을 무시하고 실행 (수동 테스트용)
  --dry-run     조건 확인만 하고 실행하지 않음
  --check-auth  인증만 확인한다 (짧은 질문 하나, 비용 거의 없음)
"""
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

HARNESS = Path(__file__).resolve().parent
ROOT = HARNESS.parent
CONFIG = json.loads((HARNESS / "config.json").read_text())
USAGE = HARNESS / "usage"
LEDGER = USAGE / "ledger.jsonl"
STATE = USAGE / "state.json"
LOGS = HARNESS / "logs"
LOCK = HARNESS / ".lock"
PROJECTS = Path.home() / ".claude" / "projects"
HARNESS_PROJECT_KEY = "fold8-worker-appintoss"
KST = timezone(timedelta(hours=9))

RATE_LIMIT_PATTERN = re.compile(r"rate.?limit|usage limit|limit reached|limit will reset|429|overloaded", re.I)
AUTH_PATTERN = re.compile(r"failed to authenticate|oauth|invalid api key|not logged in|please run /login|401", re.I)
RAN_STATUSES = {"ok", "error", "budget", "timeout", "rate_limited", "auth_error", "incomplete"}
REPORT_HEADER = "## 사이클"
FAILURE_HELP = {
    "auth_error": "인증 실패. 터미널에서 `claude setup-token`으로 토큰을 다시 발급해 "
                  "`~/.config/fold8/claude-oauth-token`에 저장한 뒤 `bash harness/run.sh --check-auth`로 확인한다.",
    "incomplete": "사이클이 보고서를 쓰지 않고 끝났다 (서브에이전트를 기다리지 않았을 가능성). 로그를 확인한다.",
    "flagged": "모델의 안전 필터가 요청을 막았다. 로그의 Details 코드를 보고, 지시문(prompts/cycle.md, 에이전트 파일, 지시서)에서 "
               "필터에 걸릴 만한 표현을 고친다. 2026-11-24에는 '사고 과정을 기록하라'는 표현이 reasoning_extraction으로 막혔다.",
    "timeout": "제한 시간 안에 끝나지 않았다. 로그를 확인한다.",
    "budget": "사이클 예산 상한에 걸렸다.",
    "rate_limited": "사용량 한도에 걸렸다. 오늘 남은 사이클은 건너뛰고, 내일부터 하루 사이클 수가 절반으로 줄어든다.",
    "error": "실행 오류. 로그를 확인한다.",
}

sys.path.insert(0, str(HARNESS))
from analyze_usage import weighted  # noqa: E402
from cycle_usage import session_usage  # noqa: E402
from trace_cycle import write_trace  # noqa: E402


def now() -> datetime:
    return datetime.now(KST)


def read_ledger() -> list[dict]:
    if not LEDGER.exists():
        return []
    return [json.loads(line) for line in LEDGER.read_text().splitlines() if line.strip()]


def append_ledger(entry: dict) -> None:
    USAGE.mkdir(exist_ok=True)
    with LEDGER.open("a") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")


def load_state() -> dict:
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {"cycles_per_day": CONFIG["initial_cycles_per_day"], "adjusted_for": None, "history": []}


def save_state(state: dict) -> None:
    USAGE.mkdir(exist_ok=True)
    STATE.write_text(json.dumps(state, ensure_ascii=False, indent=2))


def day_of(entry: dict) -> str:
    return entry["start"][:10]


def adjust_cycles(state: dict, ledger: list[dict], today: str) -> dict:
    """어제 결과를 보고 하루 사이클 수를 조정한다.

    - 어제 한도 초과가 있었으면 절반으로 줄인다 (2시간 간격이라 1씩 줄이면 너무 느리다).
    - 최근 N일 동안 한도 초과 없이 실행한 사이클이 모두 정상이면 1 늘린다.
      (대표가 쓰는 시간에는 건너뛰므로 계획한 횟수를 다 채웠는지는 보지 않는다.)
    """
    if state["adjusted_for"] == today:
        return state
    days: dict[str, list[dict]] = {}
    for e in ledger:
        if e["status"] in RAN_STATUSES and day_of(e) < today:
            days.setdefault(day_of(e), []).append(e)

    n = state["cycles_per_day"]
    reason = "변경 없음"
    recent = sorted(days)[-CONFIG["grow_after_clean_days"]:]
    if recent and any(e["status"] == "rate_limited" for e in days[recent[-1]]):
        n, reason = max(1, n // 2), "어제 한도 초과"
    elif len(recent) == CONFIG["grow_after_clean_days"] and all(
        all(e["status"] == "ok" for e in days[d]) for d in recent
    ):
        n, reason = min(CONFIG["max_cycles_per_day"], n + 1), f"최근 {len(recent)}일 모두 정상"

    state["history"].append({"day": today, "from": state["cycles_per_day"], "to": n, "reason": reason})
    state["history"] = state["history"][-30:]
    state["cycles_per_day"] = n
    state["adjusted_for"] = today
    return state


def user_active_recently(minutes: int) -> bool:
    cutoff = time.time() - minutes * 60
    for path in PROJECTS.glob("*/*.jsonl"):
        if HARNESS_PROJECT_KEY in path.parent.name:
            continue
        if path.stat().st_mtime > cutoff:
            return True
    return False


def in_window(t: datetime) -> bool:
    first = min(CONFIG["slots"])
    start = t.replace(hour=int(first[:2]), minute=int(first[3:]), second=0, microsecond=0)
    # 마지막 슬롯 시작 후 사이클 제한 시간까지를 허용한다.
    last = max(CONFIG["slots"])
    end = t.replace(hour=int(last[:2]), minute=int(last[3:]), second=0, microsecond=0)
    return start - timedelta(minutes=10) <= t <= end + timedelta(minutes=10)


def check_gates(force: bool, state: dict, ledger: list[dict]) -> str | None:
    """실행하면 안 되는 이유를 돌려준다. 실행해도 되면 None."""
    t = now()
    today = t.date().isoformat()
    ran = [e for e in ledger if day_of(e) == today and e["status"] in RAN_STATUSES]
    pause = HARNESS / "PAUSE"
    if pause.exists():
        # 내용이 시각(예: 2026-11-26T11:00:00+09:00)이면 그때까지만 멈추고, 지나면 파일을 지운다.
        try:
            until = datetime.fromisoformat(pause.read_text().strip())
        except ValueError:
            return "PAUSE 파일이 있음"
        if t < until:
            return f"{until:%m-%d %H:%M}까지 일시정지 (PAUSE)"
        pause.unlink()
    if LOCK.exists() and time.time() - LOCK.stat().st_mtime < CONFIG["cycle_timeout_min"] * 60 + 300:
        return "다른 사이클이 실행 중"
    if force:
        return None
    if not in_window(t):
        return "실행 시간대가 아님"
    if any(e["status"] == "rate_limited" for e in ran):
        return "오늘 한도 초과가 이미 발생"
    if any(e["status"] == "auth_error" for e in ran):
        return "오늘 인증 실패가 이미 발생"
    # 하네스가 대표의 구독 사용량을 다 쓰지 않도록 하루 상한을 둔다 (정가 환산, 서브에이전트 포함).
    spent = sum(e.get("cost_usd") or 0 for e in ran)
    if spent >= CONFIG["max_daily_usd"]:
        return f"오늘 사용량 상한 도달 (정가 환산 ${spent:.1f} / ${CONFIG['max_daily_usd']})"
    if len(ran) >= state["cycles_per_day"]:
        return f"오늘 계획한 {state['cycles_per_day']}회를 모두 실행"
    # 0이면 대표가 Claude를 쓰는 중이어도 건너뛰지 않는다 (2026-11-23 대표 결정: 2시간마다 무조건 실행, 하루 상한으로만 조절).
    if CONFIG["user_idle_min"] and user_active_recently(CONFIG["user_idle_min"]):
        return f"최근 {CONFIG['user_idle_min']}분 안에 사용자 세션 활동이 있음"
    return None


def run_claude(t: datetime) -> dict:
    prompt = (HARNESS / "prompts" / "cycle.md").read_text()
    prompt = (prompt.replace("{date}", t.date().isoformat()).replace("{time}", t.strftime("%H:%M"))
              .replace("{stamp}", t.strftime("%Y-%m-%d-%H%M")))
    cmd = [
        "claude", "-p", prompt,
        "--output-format", "json",
        # 무인 실행이라 승인할 사람이 없다. 허용 목록 밖의 도구는 기다리지 않고 바로 거부한다.
        # (acceptEdits + --permission-prompts none은 서브에이전트의 권한 요청에서 멈췄다.)
        "--permission-mode", "dontAsk",
        # 프로젝트 settings.json의 allow 규칙은 무인 모드에서 적용되지 않아 CLI로 넘긴다.
        # deny 규칙(harness/, .claude/ 수정 금지)은 settings.json에서도 적용된다.
        "--allowedTools", *CONFIG["allowed_tools"],
        "--disallowedTools", *CONFIG["disallowed_tools"],
        "--max-budget-usd", str(CONFIG["max_cycle_usd"]),
        "--effort", CONFIG["effort"],
        # 오케스트레이터는 진행 관리만 해서 가벼운 모델로 충분하다. 서브에이전트 모델은 각 에이전트 파일에서 정한다.
        "--model", CONFIG["orchestrator_model"],
    ]
    LOGS.mkdir(exist_ok=True)
    log_path = LOGS / f"{t.strftime('%Y%m%d-%H%M')}.json"
    started = time.time()
    try:
        proc = subprocess.run(
            cmd, cwd=ROOT, capture_output=True, text=True, timeout=CONFIG["cycle_timeout_min"] * 60
        )
    except subprocess.TimeoutExpired as exc:
        out = exc.stdout.decode(errors="replace") if isinstance(exc.stdout, bytes) else exc.stdout
        log_path.write_text(out or "")
        return {"status": "timeout", "duration_s": round(time.time() - started), "log": log_path.name}

    log_path.write_text(proc.stdout + ("\n--- stderr ---\n" + proc.stderr if proc.stderr else ""))
    entry = {"duration_s": round(time.time() - started), "exit_code": proc.returncode, "log": log_path.name}
    try:
        result = json.loads(proc.stdout)
    except json.JSONDecodeError:
        text = proc.stdout + proc.stderr
        if AUTH_PATTERN.search(text):
            entry["status"] = "auth_error"
        else:
            entry["status"] = "rate_limited" if RATE_LIMIT_PATTERN.search(text) else "error"
        entry["error"] = text[-500:]
        return entry

    usage = result.get("usage") or {}
    entry.update({
        "session_id": result.get("session_id"),
        "num_turns": result.get("num_turns"),
        "cost_usd": result.get("total_cost_usd"),
        "usage": {k: usage.get(k) for k in (
            "input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"
        )},
        # usage와 weighted는 메인(오케스트레이터) 대화만 센 값이다. 서브에이전트까지 합친 값은 weighted_total.
        "weighted": round(weighted(usage)),
    })
    if result.get("session_id"):
        full = session_usage(result["session_id"])
        entry["weighted_total"] = round(full["total"].get("weighted", 0))
        entry["by_role"] = {role: round(u["weighted"]) for role, u in full.items() if role != "total"}
    # 허용 목록 밖이라 자동 거부된 명령. 자주 거부되는 명령은 허용 목록을 손볼 근거가 된다.
    denials = result.get("permission_denials") or []
    entry["denials"] = [f"{d.get('tool_name')}: {str(d.get('tool_input'))[:80]}" for d in denials][:10]
    subtype = result.get("subtype", "")
    text = str(result.get("result", ""))
    if result.get("api_error_status") == 429 or (result.get("is_error") and RATE_LIMIT_PATTERN.search(text)):
        entry["status"] = "rate_limited"
    elif result.get("is_error") and "safeguards flagged" in text:
        entry["status"] = "flagged"
    elif result.get("is_error") and AUTH_PATTERN.search(text):
        entry["status"] = "auth_error"
    elif "budget" in subtype:
        entry["status"] = "budget"
    elif result.get("is_error") or proc.returncode != 0:
        entry["status"] = "error"
    elif REPORT_HEADER not in text:
        # 2026-11-21 03:15: 서브에이전트를 백그라운드로 띄우고 보고서 없이 끝났는데 ok로 기록됐다.
        entry["status"] = "incomplete"
    else:
        entry["status"] = "ok"
    entry["summary"] = text[-800:]
    return entry


def check_auth() -> None:
    cmd = ["claude", "-p", "OK라고만 답해", "--output-format", "json", "--max-turns", "1"]
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=120)
    text = proc.stdout + proc.stderr
    try:
        result = json.loads(proc.stdout)
        ok = not result.get("is_error") and proc.returncode == 0
    except json.JSONDecodeError:
        ok = False
    source = "장기 토큰" if os.environ.get("CLAUDE_CODE_OAUTH_TOKEN") else "로그인 세션"
    print(f"인증 {'정상' if ok else '실패'} ({source})" + ("" if ok else f": {text[-300:]}"))
    sys.exit(0 if ok else 1)


def notify(title: str, message: str) -> None:
    script = f"display notification {json.dumps(message)} with title {json.dumps(title)}"
    subprocess.run(["osascript", "-e", script], capture_output=True, check=False)


def report_failure(t: datetime, entry: dict) -> None:
    """사이클이 실패하면 오케스트레이터가 보고서를 못 쓰므로 실행기가 대신 남긴다."""
    status = entry["status"]
    help_text = FAILURE_HELP.get(status, FAILURE_HELP["error"])
    reports = ROOT / "docs" / "reports"
    reports.mkdir(parents=True, exist_ok=True)
    path = reports / f"{t.date().isoformat()}.md"
    header = "" if path.exists() else f"# {t.date().isoformat()} 작업 보고서\n"
    with path.open("a") as f:
        f.write(f"{header}\n## 사이클 {t.strftime('%H:%M')} — ⚠️ 실행 실패 ({status})\n"
                f"- 원인: {help_text}\n- 로그: `harness/logs/{entry.get('log', '-')}`\n"
                f"- 대표 확인 필요: 있음\n")
    notify("appintoss 하네스 실패", f"{t.strftime('%H:%M')} {status}: {help_text[:80]}")


def git_commit(message: str) -> None:
    subprocess.run(["git", "add", "-A"], cwd=ROOT, check=False)
    if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT).returncode != 0:
        subprocess.run(["git", "commit", "-q", "-m", message], cwd=ROOT, check=False)


def main() -> None:
    if "--check-auth" in sys.argv:
        check_auth()
    force = "--force" in sys.argv
    dry_run = "--dry-run" in sys.argv
    t = now()
    ledger = read_ledger()
    state = load_state()
    today = t.date().isoformat()

    first_today = not any(day_of(e) == today and e["status"] in RAN_STATUSES for e in ledger)
    if first_today and not dry_run:
        state = adjust_cycles(state, ledger, today)
        save_state(state)

    reason = check_gates(force, state, ledger)
    if reason or dry_run:
        status = "dry_run" if dry_run and not reason else "skipped"
        print(f"[{t.isoformat(timespec='seconds')}] {status}: {reason or '실행 가능'} "
              f"(하루 {state['cycles_per_day']}회)")
        if status == "skipped" and not dry_run:
            append_ledger({"start": t.isoformat(timespec="seconds"), "status": "skipped", "reason": reason})
        return

    LOCK.write_text(str(os.getpid()))
    try:
        if first_today:
            subprocess.run([sys.executable, "-E", "-s", str(HARNESS / "analyze_usage.py")],
                           cwd=HARNESS, capture_output=True, check=False)
        entry = {"start": t.isoformat(timespec="seconds"), "forced": force, **run_claude(t)}
        # 지시서(docs/guides/worklog.md)대로 이번 사이클에 작업 기록을 덧붙인 역할을 기록한다.
        worklog = ROOT / "docs" / "worklog"
        entry["worklog"] = sorted(p.stem for p in worklog.glob("*.md") if p.stat().st_mtime >= t.timestamp()) \
            if worklog.exists() else []
        append_ledger(entry)
        print(json.dumps(entry, ensure_ascii=False))
        if entry["status"] != "ok":
            report_failure(t, entry)
        if entry.get("session_id"):
            try:
                write_trace(entry["session_id"], entry["start"])  # 에이전트별 작업 일지 (docs/traces/)
            except Exception as exc:  # 일지 실패가 커밋을 막지 않게 한다
                print(f"작업 일지 생성 실패: {exc}")
        git_commit(f"harness: 사이클 {t.strftime('%Y-%m-%d %H:%M')} ({entry['status']})")
    finally:
        LOCK.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
