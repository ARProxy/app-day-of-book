// B3 문장 고르기의 조각 나누기. 서버 응답(전체 글 + 표시된 구간 후보)을 "눌러서 고르는 조각" 목록으로 바꾼다.
//
// 시안 B3 는 문장 단위(`.sent`)로 눌러 고른다. 서버 구간(span)은 표시된 단어 묶음이라 문장 경계와 다를 수 있으므로
// 자르는 자리를 (1) 문장 끝 부호 뒤 (2) 줄바꿈 (3) 구간의 시작·끝 으로 두고, 구간 안에 들어 있는 조각을 처음부터 골라 둔다.
// 글만 있고 구간이 없으면(표시를 못 찾음) 아무것도 고르지 않은 채 사용자가 고른다 (서버 CaptureResponse 주석과 같음).
import type { CaptureResponse } from '../api/types';

export interface CaptureSegment {
  /** 전체 글에서의 위치. 조각 목록은 이 값으로 정렬돼 있다 */
  start: number;
  end: number;
  /** 화면에 보이는 글 (앞뒤 공백·줄바꿈을 뗀 것) */
  text: string;
  /** 표시된 구간 안에 있어 처음부터 골라진 조각 */
  marked: boolean;
}

/** 문장 끝 부호. 뒤에 공백·줄바꿈이 오면 자른다 (닫는 따옴표·괄호가 바로 붙어 있으면 그 뒤에서) */
const SENTENCE_END = /[.?!。！？…][”’"')\]】」』]*(?=\s)/g;

function cutPoints(text: string, spans: CaptureResponse['spans']): number[] {
  const points = new Set<number>([0, text.length]);
  for (const match of text.matchAll(SENTENCE_END)) {
    points.add(match.index + match[0].length);
  }
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\n') points.add(i);
  }
  for (const span of spans) {
    if (span.start >= 0 && span.start <= text.length) points.add(span.start);
    if (span.end >= 0 && span.end <= text.length) points.add(span.end);
  }
  return [...points].sort((a, b) => a - b);
}

/** 조각이 어느 구간 안에 (공백을 뺀 부분이) 들어 있는가 */
function insideSpan(start: number, end: number, spans: CaptureResponse['spans']): boolean {
  return spans.some((span) => span.start <= start && end <= span.end);
}

export function splitCaptureSegments(capture: Pick<CaptureResponse, 'text' | 'spans'>): CaptureSegment[] {
  const { text, spans } = capture;
  const points = cutPoints(text, spans);
  const segments: CaptureSegment[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const rawStart = points[i] ?? 0;
    const rawEnd = points[i + 1] ?? text.length;
    const raw = text.slice(rawStart, rawEnd);
    const leading = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;
    const start = rawStart + leading;
    const end = start + trimmed.length;
    segments.push({ start, end, text: trimmed, marked: insideSpan(start, end, spans) });
  }
  return segments;
}

/** 고른 조각을 읽는 순서대로 한 문장으로 잇는다. 줄바꿈은 공백으로 */
export function joinSegments(segments: CaptureSegment[], picked: ReadonlySet<number>): string {
  return segments
    .filter((_, index) => picked.has(index))
    .map((s) => s.text.replace(/\s*\n\s*/g, ' '))
    .join(' ')
    .trim();
}
