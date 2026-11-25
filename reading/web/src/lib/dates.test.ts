import { describe, expect, it } from 'vitest';
import {
  formatAgo,
  formatAgoRounded,
  formatClock,
  formatElapsedLabel,
  formatOrdinal,
  formatReturnDay,
  formatUntil,
  toIsoDate,
  truncate,
} from './dates';

const now = new Date(2026, 10, 25, 9, 0); // 2026-11-25 09:00 로컬

describe('formatReturnDay', () => {
  it('오늘·내일·날짜를 시안 문구로 바꾼다', () => {
    expect(formatReturnDay('2026-11-25', now)).toBe('오늘 돌아와요');
    expect(formatReturnDay('2026-11-26', now)).toBe('내일 돌아와요');
    expect(formatReturnDay('2026-12-14', now)).toBe('12월 14일에 돌아와요');
  });

  it('지난 날짜와 null은 각각 오늘·빈 문자열', () => {
    expect(formatReturnDay('2026-11-20', now)).toBe('오늘 돌아와요');
    expect(formatReturnDay(null, now)).toBe('');
  });
});

describe('formatClock (시안 D4 "매일 오전 7:30")', () => {
  it('서버 LocalTime 을 오전·오후 12시간제로 바꾼다', () => {
    expect(formatClock('07:30')).toBe('오전 7:30');
    expect(formatClock('12:30:00')).toBe('오후 12:30');
    expect(formatClock('00:05')).toBe('오전 12:05');
    expect(formatClock('22:30')).toBe('오후 10:30');
  });

  it('모양이 아니면 그대로 돌려준다', () => {
    expect(formatClock('아침')).toBe('아침');
  });
});

describe('C1·C3·C4 문구 도우미', () => {
  it('formatUntil: 시안 C4 "3주 뒤"', () => {
    expect(formatUntil(new Date(2026, 11, 16), now)).toBe('3주 뒤');
    expect(formatUntil(new Date(2026, 10, 26), now)).toBe('내일');
    expect(formatUntil(new Date(2026, 10, 28), now)).toBe('3일 뒤');
  });

  it('formatAgo·formatAgoRounded: 시안 C1 "3주 전 저장", C3 "3주 전의 나는"', () => {
    expect(formatAgo(new Date(2026, 10, 4), now)).toBe('3주 전');
    expect(formatAgo(new Date(2026, 10, 24), now)).toBe('어제');
    expect(formatAgo(new Date(2026, 10, 20), now)).toBe('5일 전');
    expect(formatAgoRounded(new Date(2026, 10, 2), now)).toBe('3주 전');
    expect(formatAgoRounded(new Date(2026, 10, 20), now)).toBe('5일 전');
  });

  it('formatOrdinal: 시안 C1 "세 번째로 돌아온 문장"', () => {
    expect(formatOrdinal(1)).toBe('첫 번째');
    expect(formatOrdinal(3)).toBe('세 번째');
    expect(formatOrdinal(11)).toBe('11번째');
  });

  it('formatElapsedLabel: 시안 C3 "처음 저장한 날 · 하루 뒤 · 사흘 뒤"', () => {
    expect(formatElapsedLabel(0)).toBe('처음 저장한 날');
    expect(formatElapsedLabel(1)).toBe('하루 뒤');
    expect(formatElapsedLabel(3)).toBe('사흘 뒤');
    expect(formatElapsedLabel(7)).toBe('일주일 뒤');
    expect(formatElapsedLabel(21)).toBe('3주 뒤');
    expect(formatElapsedLabel(10)).toBe('10일 뒤');
  });
});

describe('toIsoDate / truncate', () => {
  it('로컬 날짜를 YYYY-MM-DD 로 만든다', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('긴 글귀는 말줄임표로 줄인다', () => {
    expect(truncate('가나다라마', 3)).toBe('가나다…');
    expect(truncate('짧다', 10)).toBe('짧다');
  });
});
