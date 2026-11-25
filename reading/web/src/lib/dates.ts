// 날짜 표시 도우미. 서버는 KST 기준 LocalDate 를 주고, 기기도 한국 사용자 전제라 로컬 날짜로 비교한다.

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** 로컬 날짜를 `YYYY-MM-DD` 로 */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function dayDiff(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** 시안 D1 문구: "오늘 돌아와요" / "내일 돌아와요" / "12월 14일에 돌아와요" */
export function formatReturnDay(nextReviewAt: string | null, now: Date = new Date()): string {
  if (!nextReviewAt) return '';
  const target = parseIsoDate(nextReviewAt);
  if (!target) return '';
  const diff = dayDiff(now, target);
  if (diff <= 0) return '오늘 돌아와요';
  if (diff === 1) return '내일 돌아와요';
  return `${target.getMonth() + 1}월 ${target.getDate()}일에 돌아와요`;
}

/** 글귀를 목록 한 줄에 맞게 줄인다 */
export function truncate(text: string, max = 24): string {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
}
