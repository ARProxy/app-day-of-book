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

/** `YYYY-MM-DD` 또는 ISO 시각 문자열을 Date 로. 날짜만 있으면 로컬 자정, 시각이 있으면 그대로 파싱 */
export function parseIsoDate(iso: string): Date | null {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? null : t;
}

/** 두 날짜의 "며칠 차이" (로컬 날짜 기준, 시각 무시) */
export function dayDiff(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** "12월 14일" */
export function formatMonthDay(date: Date): string {
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/** 시안 D1 문구: "오늘 돌아와요" / "내일 돌아와요" / "12월 14일에 돌아와요" */
export function formatReturnDay(nextReviewAt: string | null, now: Date = new Date()): string {
  if (!nextReviewAt) return '';
  const target = parseIsoDate(nextReviewAt);
  if (!target) return '';
  const diff = dayDiff(now, target);
  if (diff <= 0) return '오늘 돌아와요';
  if (diff === 1) return '내일 돌아와요';
  return `${formatMonthDay(target)}에 돌아와요`;
}

/** 시안 C4 "3주 뒤" 같은 남은 기간. 1일 → "내일", 7의 배수 → "N주 뒤", 그 밖은 "N일 뒤" */
export function formatUntil(target: Date, now: Date = new Date()): string {
  const diff = dayDiff(now, target);
  if (diff <= 0) return '오늘';
  if (diff === 1) return '내일';
  if (diff % 7 === 0) return `${diff / 7}주 뒤`;
  return `${diff}일 뒤`;
}

/** 시안 C1 "3주 전 저장"의 "3주 전". 오늘 → "오늘", 1일 → "어제", 7의 배수 → "N주 전", 그 밖은 "N일 전" */
export function formatAgo(past: Date, now: Date = new Date()): string {
  const diff = dayDiff(past, now);
  if (diff <= 0) return '오늘';
  if (diff === 1) return '어제';
  if (diff % 7 === 0) return `${diff / 7}주 전`;
  return `${diff}일 전`;
}

/** 시안 C3 "3주 전의 나는" 머리글의 기간. 7일 미만은 "N일 전", 그 밖은 주 단위로 내림 */
export function formatAgoRounded(past: Date, now: Date = new Date()): string {
  const diff = dayDiff(past, now);
  if (diff <= 0) return '오늘';
  if (diff === 1) return '어제';
  if (diff < 7) return `${diff}일 전`;
  return `${Math.floor(diff / 7)}주 전`;
}

const ORDINALS = ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];

/** 시안 C1 "세 번째로 돌아온 문장"의 "세 번째". 열을 넘으면 "11번째" */
export function formatOrdinal(n: number): string {
  if (n >= 1 && n <= ORDINALS.length) return `${ORDINALS[n - 1]} 번째`;
  return `${n}번째`;
}

/** 시안 C3 타임라인 날짜 뒤 설명: 저장한 날로부터 며칠 뒤인지 */
export function formatElapsedLabel(days: number): string {
  if (days <= 0) return '처음 저장한 날';
  if (days === 1) return '하루 뒤';
  if (days === 2) return '이틀 뒤';
  if (days === 3) return '사흘 뒤';
  if (days === 4) return '나흘 뒤';
  if (days === 7) return '일주일 뒤';
  if (days % 7 === 0) return `${days / 7}주 뒤`;
  return `${days}일 뒤`;
}

/** 시안 D4 "매일 오전 7:30"의 시각 부분. 서버 LocalTime `HH:mm`(또는 `HH:mm:ss`) → "오전 7:30" / "오후 10:30". 모양이 아니면 그대로 */
export function formatClock(time: string): string {
  const m = /^(\d{2}):(\d{2})/.exec(time);
  if (!m) return time;
  const hour = Number(m[1]);
  const minute = m[2];
  if (hour < 0 || hour > 23) return time;
  const period = hour < 12 ? '오전' : '오후';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${period} ${h12}:${minute}`;
}

/** 글귀를 목록 한 줄에 맞게 줄인다 */
export function truncate(text: string, max = 24): string {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
}
