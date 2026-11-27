import { describe, expect, it } from 'vitest';
import type { CaptureSpan } from '../api/types';
import { joinSegments, splitCaptureSegments } from './captureSegments';

function span(text: string, start: number, marks: CaptureSpan['marks'] = ['HIGHLIGHT']): CaptureSpan {
  return { text, start, end: start + text.length, firstWordIndex: 0, lastWordIndex: 0, marks };
}

describe('B3 조각 나누기 (lib/captureSegments)', () => {
  it('문장 끝 부호 뒤에서 자르고, 구간 안의 문장만 골라 둔다 (시안 B3 예시)', () => {
    const text =
      '님은 갔습니다. 아아, 사랑하는 나의 님은 갔습니다. 우리는 만날 때에 떠날 것을 염려하는 것과 같이 떠날 때에 다시 만날 것을 믿습니다.';
    const picked = '우리는 만날 때에 떠날 것을 염려하는 것과 같이 떠날 때에 다시 만날 것을 믿습니다.';
    const segments = splitCaptureSegments({ text, spans: [span(picked, text.indexOf(picked))] });

    expect(segments.map((s) => s.text)).toEqual([
      '님은 갔습니다.',
      '아아, 사랑하는 나의 님은 갔습니다.',
      picked,
    ]);
    expect(segments.map((s) => s.marked)).toEqual([false, false, true]);
    // 조각 글은 전체 글의 해당 위치와 같다 (서버 Span 과 같은 약속)
    for (const s of segments) expect(text.slice(s.start, s.end)).toBe(s.text);
  });

  it('줄바꿈(시)에서도 자르고, 구간 경계가 문장 중간이면 거기서도 자른다', () => {
    const text = '내를 건너서 숲으로\n고개를 넘어서 마을로\n어제도 가고 오늘도 갈\n나의 길 새로운 길';
    // 둘째 줄의 "넘어서 마을로" 만 형광펜
    const marked = '넘어서 마을로';
    const segments = splitCaptureSegments({ text, spans: [span(marked, text.indexOf(marked))] });

    expect(segments.map((s) => s.text)).toEqual([
      '내를 건너서 숲으로',
      '고개를',
      '넘어서 마을로',
      '어제도 가고 오늘도 갈',
      '나의 길 새로운 길',
    ]);
    expect(segments.filter((s) => s.marked).map((s) => s.text)).toEqual([marked]);
  });

  it('줄을 넘는 구간(끝 단어와 다음 줄 첫 단어)은 줄바꿈에서 두 조각으로 나뉘되 둘 다 골라진다', () => {
    const text = '첫 줄의 끝\n둘째 줄의 시작 그리고 끝';
    const marked = '끝\n둘째';
    const segments = splitCaptureSegments({ text, spans: [span(marked, text.indexOf(marked))] });

    expect(segments.map((s) => s.text)).toEqual(['첫 줄의', '끝', '둘째', '줄의 시작 그리고 끝']);
    expect(segments.map((s) => s.marked)).toEqual([false, true, true, false]);
    expect(joinSegments(segments, new Set([1, 2]))).toBe('끝 둘째');
  });

  it('구간이 없으면 아무것도 골라져 있지 않고, 빈 글이면 조각이 없다', () => {
    const none = splitCaptureSegments({ text: '하나. 둘! 셋?', spans: [] });
    expect(none.map((s) => s.text)).toEqual(['하나.', '둘!', '셋?']);
    expect(none.every((s) => !s.marked)).toBe(true);

    expect(splitCaptureSegments({ text: '', spans: [] })).toEqual([]);
    expect(splitCaptureSegments({ text: '  \n \n', spans: [] })).toEqual([]);
  });

  it('고른 조각을 읽는 순서로 공백 하나로 잇고, 안 고른 것은 뺀다', () => {
    const segments = splitCaptureSegments({ text: '가. 나. 다.', spans: [] });
    expect(joinSegments(segments, new Set([2, 0]))).toBe('가. 다.');
    expect(joinSegments(segments, new Set())).toBe('');
  });

  it('닫는 따옴표가 부호 뒤에 붙어 있으면 따옴표 뒤에서 자른다', () => {
    const segments = splitCaptureSegments({ text: '"가자." 그가 말했다.', spans: [] });
    expect(segments.map((s) => s.text)).toEqual(['"가자."', '그가 말했다.']);
  });
});
