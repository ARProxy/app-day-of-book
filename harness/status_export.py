"""진행 현황 대시보드(claude.ai 아티팩트)에 올릴 데이터 파일을 만든다.

백로그, 실행 기록(ledger), 서버 코드의 API, 마지막 테스트 결과, inbox 열린 질문을 읽어
`docs/status/*.json`({rows, meta})으로 쓴다. 대시보드 페이지는 이 파일들을 그린다.

사용법: python3 -E -s status_export.py
"""
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

HARNESS = Path(__file__).resolve().parent
ROOT = HARNESS.parent
OUT = ROOT / "docs" / "status"
KST = timezone(timedelta(hours=9))
CODE = Path(__file__).read_text()

AREA_BY_PREFIX = [
    (r"^D-I", lambda title: "미니앱" if "미니앱" in title or "reading/web" in title else ("인프라" if "Dockerfile" in title or "compose" in title else "서버")),
    (r"^D-E", lambda title: "인프라" if "인프라" in title else ("디자인" if "화면" in title or "목업" in title else "설계")),
    (r"^D-R", lambda title: "리서치"),
    (r"^D-P", lambda title: "기획"),
    (r"^C-", lambda title: "공통"),
    (r"^F-", lambda title: "친구 앱 (보류)"),
]


def status_of(cell: str) -> str:
    c = cell.strip()
    if c.startswith("done"):
        return "완료"
    if c.startswith("in_progress") or c.startswith("비평 대기") or "진행 중" in c or c.startswith("대화 세션에서 v0.1"):
        return "진행 중"
    if c.startswith("blocked"):
        return "막힘"
    return "할 일"


def short_title(text: str) -> str:
    text = re.sub(r"^\s*\([^)]*\)\s*", "", text)  # 앞머리 괄호 메모 "(후속 메모, …)" 제거
    t = re.split(r"[:→(]", text, maxsplit=1)[0]
    return re.sub(r"[`*]", "", t).strip()[:40]


def tasks() -> list[dict]:
    rows = []
    for line in (ROOT / "docs" / "backlog.md").read_text().splitlines():
        m = re.match(r"^\| ([A-Z]-[A-Z]+\d+[a-z]?) \| (.*)\| ([^|]*) \|$", line)
        if not m:
            continue
        tid, middle, st = m.group(1), m.group(2), m.group(3)
        title = short_title(middle.split("|")[0])
        area = next((fn(middle) for pat, fn in AREA_BY_PREFIX if re.match(pat, tid)), "기타")
        if tid == "D-E4":
            area = "디자인"
        rows.append({"id": tid, "area": area, "title": title, "status": status_of(st)})
    return rows


def apis() -> list[dict]:
    rows = []
    for f in sorted((ROOT / "reading" / "server" / "src" / "main" / "java").rglob("*Controller.java")):
        text = f.read_text()
        base = re.search(r'@RequestMapping\("([^"]*)"\)', text)
        prefix = base.group(1) if base else ""
        for m in re.finditer(r'@(Get|Post|Put|Patch|Delete)Mapping(?:\("([^"]*)"\))?', text):
            path = m.group(2) or ""
            full = path if path.startswith("/api") else prefix + path
            rows.append({"method": m.group(1).upper(), "path": full, "file": f.name})
    return rows


def tests() -> list[dict]:
    rows = []
    for x in sorted((ROOT / "reading" / "server" / "build" / "test-results" / "test").glob("*.xml")):
        m = re.search(r'<testsuite name="([^"]+)" tests="(\d+)" skipped="(\d+)" failures="(\d+)" errors="(\d+)"', x.read_text())
        if m:
            rows.append({"suite": m.group(1).split(".")[-1], "tests": int(m.group(2)),
                         "failed": int(m.group(4)) + int(m.group(5))})
    return rows


def cycles() -> list[dict]:
    """보고서 제목의 시각은 오케스트레이터가 잘못 적은 적이 있어(2026-11-24 04:00을 02:00으로), 날짜 안의 순서로 맞춘다."""
    titles: dict[str, list[str]] = {}
    for rep in sorted((ROOT / "docs" / "reports").glob("2026-*.md")):
        titles[rep.stem] = [m.group(1).strip()[:60] for m in re.finditer(r"^## 사이클 \d{2}:\d{2} — (.+)$", rep.read_text(), re.M)]
    rows, seen = [], {}
    for line in (HARNESS / "usage" / "ledger.jsonl").read_text().splitlines():
        e = json.loads(line)
        if e["status"] == "skipped":
            continue
        day, hm = e["start"][:10], e["start"][11:16]
        n = seen.get(day, 0)
        seen[day] = n + 1
        day_titles = titles.get(day, [])
        rows.append({"start": f"{day} {hm}", "status": e["status"], "cost_usd": round(e.get("cost_usd") or 0, 2),
                     "task": day_titles[n] if n < len(day_titles) else ""})
    return rows[-20:]


def inbox() -> list[dict]:
    text = (ROOT / "docs" / "inbox.md").read_text()
    open_part = text.split("## 열린 질문", 1)[1].split("\n## ", 1)[0] if "## 열린 질문" in text else ""
    return [{"question": m.group(1).strip()} for m in re.finditer(r"^### (.+)$", open_part, re.M)]


def write(name: str, rows: list, how: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    meta = [{"label": "만든 곳", "value": "harness/status_export.py"},
            {"label": "읽은 것", "value": how},
            {"label": "만든 시각", "value": datetime.now(KST).strftime("%Y-%m-%d %H:%M KST")}]
    (OUT / f"{name}.json").write_text(json.dumps({"rows": rows, "meta": meta}, ensure_ascii=False, indent=1))


def main() -> None:
    write("tasks", tasks(), "docs/backlog.md 작업 표")
    write("apis", apis(), "reading/server 컨트롤러의 매핑 어노테이션")
    write("tests", tests(), "reading/server/build/test-results (마지막 테스트 실행)")
    write("cycles", cycles(), "harness/usage/ledger.jsonl, docs/reports")
    write("inbox", inbox(), "docs/inbox.md 열린 질문")
    for f in sorted(OUT.glob("*.json")):
        print(f.relative_to(ROOT), len(json.loads(f.read_text())["rows"]), "rows")


if __name__ == "__main__":
    main()
