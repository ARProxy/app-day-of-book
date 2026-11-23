"""Claude Code 대화 기록에서 토큰 사용 패턴을 분석한다.

입력: ~/.claude/projects/*/*.jsonl (메시지별 usage와 timestamp)
출력:
- harness/usage/profile.json         budget.py가 읽는 사용 프로필
- docs/reports/usage-analysis.md     사람이 읽는 분석 보고서

토큰 종류마다 비용이 다르므로 입력 토큰 1개를 기준으로 한 "가중 토큰"으로 비교한다.
가중치는 API 가격 비율(입력 1, 캐시 생성 1.25~2, 캐시 읽기 0.1, 출력 5)을 근사한 값이다.
"""
import json
import statistics
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROJECTS = Path.home() / ".claude" / "projects"
HARNESS = Path(__file__).resolve().parent
ROOT = HARNESS.parent
KST = timezone(timedelta(hours=9))

# 하네스 배치 실행은 appintoss 폴더에서 돌기 때문에 이 프로젝트 키로 구분한다.
# 이전 하네스(startup, 2026-11-09~21)의 기록도 하네스로 센다. 빼면 대표의 새벽 사용량처럼 보인다.
HARNESS_PROJECT_KEYS = ("fold8-worker-appintoss", "fold8-worker-startup")

WEIGHTS = {
    "input_tokens": 1.0,
    "cache_5m": 1.25,
    "cache_1h": 2.0,
    "cache_read_input_tokens": 0.1,
    "output_tokens": 5.0,
}


def weighted(usage: dict) -> float:
    creation = usage.get("cache_creation") or {}
    cache_5m = creation.get("ephemeral_5m_input_tokens", 0)
    cache_1h = creation.get("ephemeral_1h_input_tokens", 0)
    if not creation:
        cache_5m = usage.get("cache_creation_input_tokens", 0)
    return (
        usage.get("input_tokens", 0) * WEIGHTS["input_tokens"]
        + cache_5m * WEIGHTS["cache_5m"]
        + cache_1h * WEIGHTS["cache_1h"]
        + usage.get("cache_read_input_tokens", 0) * WEIGHTS["cache_read_input_tokens"]
        + usage.get("output_tokens", 0) * WEIGHTS["output_tokens"]
    )


def load_messages() -> list[dict]:
    seen = set()
    messages = []
    for path in PROJECTS.glob("*/**/*.jsonl"):
        project = path.parts[len(PROJECTS.parts)]
        source = "harness" if any(key in project for key in HARNESS_PROJECT_KEYS) else "user"
        for line in path.open(encoding="utf-8", errors="replace"):
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            message = record.get("message") or {}
            usage = message.get("usage")
            if record.get("type") != "assistant" or not usage or not record.get("timestamp"):
                continue
            key = message.get("id") or (record.get("sessionId"), record["timestamp"])
            if key in seen:
                continue
            seen.add(key)
            messages.append({
                "time": datetime.fromisoformat(record["timestamp"].replace("Z", "+00:00")).astimezone(KST),
                "source": source,
                "model": message.get("model", "unknown"),
                "weighted": weighted(usage),
                "output": usage.get("output_tokens", 0),
            })
    messages.sort(key=lambda m: m["time"])
    return messages


def five_hour_windows(messages: list[dict]) -> list[dict]:
    """구독 한도처럼 첫 메시지부터 5시간짜리 창을 이어 붙여 창별 사용량을 구한다."""
    windows = []
    for m in messages:
        if not windows or m["time"] >= windows[-1]["start"] + timedelta(hours=5):
            windows.append({"start": m["time"], "weighted": 0.0, "messages": 0})
        windows[-1]["weighted"] += m["weighted"]
        windows[-1]["messages"] += 1
    return windows


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    values = sorted(values)
    return values[min(len(values) - 1, int(round(p * (len(values) - 1))))]


def analyze(messages: list[dict]) -> dict:
    user = [m for m in messages if m["source"] == "user"]
    harness = [m for m in messages if m["source"] == "harness"]

    daily = defaultdict(float)
    hourly = defaultdict(float)
    weekday_hourly = defaultdict(float)
    for m in user:
        daily[m["time"].date().isoformat()] += m["weighted"]
        hourly[m["time"].hour] += m["weighted"]
        if m["time"].weekday() < 5:
            weekday_hourly[m["time"].hour] += m["weighted"]

    windows = five_hour_windows(messages)
    window_totals = [w["weighted"] for w in windows]
    daily_values = list(daily.values())
    total_hourly = sum(hourly.values()) or 1

    # 사용자 사용량이 전체의 2% 미만인 시간대를 "조용한 시간"으로 본다.
    quiet_hours = [h for h in range(24) if hourly.get(h, 0) / total_hourly < 0.02]

    return {
        "generated_at": datetime.now(KST).isoformat(timespec="seconds"),
        "weights": WEIGHTS,
        "range": {
            "first": messages[0]["time"].isoformat() if messages else None,
            "last": messages[-1]["time"].isoformat() if messages else None,
        },
        "user": {
            "messages": len(user),
            "active_days": len(daily),
            "daily_weighted": {
                "median": statistics.median(daily_values) if daily_values else 0,
                "p90": percentile(daily_values, 0.9),
                "max": max(daily_values, default=0),
            },
            "hourly_share": {h: round(hourly.get(h, 0) / total_hourly, 4) for h in range(24)},
            "weekday_hourly_share": {
                h: round(weekday_hourly.get(h, 0) / (sum(weekday_hourly.values()) or 1), 4) for h in range(24)
            },
            "quiet_hours": quiet_hours,
        },
        "five_hour_windows": {
            "count": len(windows),
            "median": statistics.median(window_totals) if window_totals else 0,
            "p90": percentile(window_totals, 0.9),
            "max": max(window_totals, default=0),
        },
        "harness": {
            "messages": len(harness),
            "weighted_total": sum(m["weighted"] for m in harness),
        },
        "models": sorted({m["model"] for m in messages}),
    }


def fmt(n: float) -> str:
    return f"{n / 1_000_000:.2f}M" if n >= 1_000_000 else f"{n / 1_000:.0f}K"


def render_report(profile: dict) -> str:
    u = profile["user"]
    w = profile["five_hour_windows"]
    bars = []
    for h in range(24):
        share = u["hourly_share"][h]
        mark = " (조용)" if h in u["quiet_hours"] else ""
        bars.append(f"| {h:02d}시 | {'█' * int(share * 100)} {share * 100:.1f}%{mark} |")
    return "\n".join([
        "# 토큰 사용 분석",
        "",
        f"> 생성: {profile['generated_at']} · 대상 기간: {profile['range']['first']} ~ {profile['range']['last']}",
        "> `harness/analyze_usage.py`가 자동 생성한다. 직접 수정하지 않는다.",
        "",
        "## 요약",
        "",
        f"- 사용자 사용일: {u['active_days']}일, 메시지 {u['messages']}개",
        f"- 하루 사용량(가중 토큰): 중앙값 {fmt(u['daily_weighted']['median'])}, "
        f"상위 10% {fmt(u['daily_weighted']['p90'])}, 최대 {fmt(u['daily_weighted']['max'])}",
        f"- 5시간 창 사용량: 중앙값 {fmt(w['median'])}, 상위 10% {fmt(w['p90'])}, 최대 {fmt(w['max'])}",
        f"- 하네스 누적 사용량: {fmt(profile['harness']['weighted_total'])} (메시지 {profile['harness']['messages']}개)",
        f"- 조용한 시간대(사용량 2% 미만): {', '.join(f'{h:02d}시' for h in u['quiet_hours']) or '없음'}",
        "",
        "가중 토큰 = 입력×1 + 캐시 생성×1.25~2 + 캐시 읽기×0.1 + 출력×5 (입력 토큰 1개 기준 상대 비용)",
        "",
        "## 시간대별 사용 비중 (KST)",
        "",
        "| 시간 | 비중 |",
        "| --- | --- |",
        *bars,
        "",
    ])


def main() -> None:
    profile = analyze(load_messages())
    (HARNESS / "usage").mkdir(exist_ok=True)
    (HARNESS / "usage" / "profile.json").write_text(json.dumps(profile, ensure_ascii=False, indent=2))
    reports = ROOT / "docs" / "reports"
    reports.mkdir(parents=True, exist_ok=True)
    (reports / "usage-analysis.md").write_text(render_report(profile))
    print(render_report(profile))


if __name__ == "__main__":
    main()
