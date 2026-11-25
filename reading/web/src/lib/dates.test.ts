import { describe, expect, it } from 'vitest';
import { formatReturnDay, toIsoDate, truncate } from './dates';

describe('formatReturnDay', () => {
  const now = new Date(2026, 10, 25, 9, 0); // 2026-11-25 09:00 로컬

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

describe('toIsoDate / truncate', () => {
  it('로컬 날짜를 YYYY-MM-DD 로 만든다', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('긴 글귀는 말줄임표로 줄인다', () => {
    expect(truncate('가나다라마', 3)).toBe('가나다…');
    expect(truncate('짧다', 10)).toBe('짧다');
  });
});
