// B3 문장 고르기 — 시안 prototype.html 의 B3 를 따른다.
// 뒤로 ‹(B1) · "문장 저장" / "남길 문장을 눌러 주세요" / 종이색 상자 안 조각들(누르면 토글, 파랗게 칠해진 것이 고른 것)
// / "파랗게 칠해진 문장이 고른 문장이에요. …" / 아래 고정 "다음"(B4, 주 버튼) + "글자 고치기"(약한 버튼 → B3m 에 고른 글을 채워 연다)
// 조각은 lib/captureSegments.ts 가 문장 끝·줄바꿈·표시 구간 경계로 자르고, 서버가 찾은 표시 구간(형광펜·밑줄)은 처음부터 골라져 있다.
// 범위는 조각 누르기로만 정한다(끌어서 정하기는 없음 — design/decisions.md D-E8). OCR 오타는 "글자 고치기"로 B3m 에서 바로 고친다.
import { css } from '@emotion/react';
import { Button } from '@toss/tds-mobile';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ScreenHeader } from '../components/ScreenHeader';
import { joinSegments, splitCaptureSegments } from '../lib/captureSegments';
import { routes, type CaptureDraft, type CaptureSelectState, type CaptureWriteState } from '../app/routes';
import { center, fixedBottom, heading, page, small } from './screenStyles';
import { MAX_QUOTE_LENGTH } from './CaptureWriteScreen';

/** 시안 `.extract` — 종이색 상자, 명조, 줄 간격 2 */
const extract = css`
  --paper: #faf6ee;
  --paper-ink: #2b2925;
  --paper-line: #ece4d3;
  @media (prefers-color-scheme: dark) {
    --paper: #26231e;
    --paper-ink: #efe7d8;
    --paper-line: #39342b;
  }
  background: var(--paper);
  color: var(--paper-ink);
  border: 1px solid var(--paper-line);
  border-radius: 16px;
  padding: 18px;
  font-family: 'Gowun Batang', 'AppleMyungjo', 'Nanum Myeongjo', 'Noto Serif KR', serif;
  font-size: 17px;
  line-height: 2;
  word-break: keep-all;
`;

/** 시안 `.sent` / `.sent.picked`. 버튼이지만 글처럼 이어 보이게 인라인으로 */
const sentence = css`
  display: inline;
  border: 0;
  padding: 0 2px;
  margin: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  border-radius: 4px;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
  text-align: left;
  &[aria-pressed='true'] {
    background: rgba(49, 130, 246, 0.25);
    box-shadow: 0 2px 0 #3182f6;
  }
`;

const actions = css`
  display: grid;
  gap: 10px;
  padding-top: 8px;
`;

/** 아래 고정 버튼이 둘(다음 + 글자 고치기)이라 `page` 의 아래 여백(140px)보다 더 비워 둔다 */
const twoButtons = css`
  padding-bottom: 200px;
`;

function readState(value: unknown): CaptureSelectState | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Partial<CaptureSelectState>;
  if (!v.capture || typeof v.capture !== 'object' || typeof v.capture.text !== 'string') return null;
  if (!Array.isArray(v.capture.spans)) return null;
  if (v.inputType !== 'PHOTO' && v.inputType !== 'SCREENSHOT') return null;
  const picked = Array.isArray(v.picked)
    ? v.picked.filter((n): n is number => typeof n === 'number')
    : undefined;
  return { capture: v.capture, inputType: v.inputType, picked };
}

export function CaptureSelectScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = readState(location.state);

  useEffect(() => {
    // 읽은 글 없이 들어오면(새로 고침 등) B1 로 보낸다 — 막다른 곳 없음
    if (!state) navigate(routes.capture, { replace: true });
  }, [state, navigate]);

  if (!state) return null;
  return <SegmentPicker state={state} />;
}

function SegmentPicker({ state }: { state: CaptureSelectState }) {
  const navigate = useNavigate();
  const segments = useMemo(() => splitCaptureSegments(state.capture), [state.capture]);
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => {
    if (state.picked) return new Set(state.picked);
    return new Set(segments.flatMap((s, i) => (s.marked ? [i] : [])));
  });

  const text = useMemo(() => joinSegments(segments, picked), [segments, picked]);
  const tooLong = text.length > MAX_QUOTE_LENGTH;
  const goBack = () => navigate(routes.capture, { replace: true });
  const goWrite = () => navigate(routes.captureWrite, { replace: true });

  const toggle = (index: number) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const canProceed = text.length > 0 && !tooLong;

  const next = () => {
    if (!canProceed) return;
    const draft: CaptureDraft = {
      text,
      inputType: state.inputType,
      select: { ...state, picked: [...picked].sort((a, b) => a - b) },
    };
    navigate(routes.captureBook, { state: draft });
  };

  // "글자 고치기": 고른 글을 B3m 입력칸에 채워 연다. 저장될 inputType 은 사진 쪽 그대로.
  // B3m 뒤로 ‹ 는 B1 이다 (B3 로 되돌리면 고친 글이 사라져 혼란 — 시안 메모와 같음). 고른 글이 없으면 빈 칸으로 연다
  const fix = () => {
    if (tooLong) return;
    const write: CaptureWriteState = { text, inputType: state.inputType };
    navigate(routes.captureWrite, { state: write });
  };

  if (segments.length === 0) {
    // 글자를 하나도 못 읽었다 (빈 상태) — 다시 찍기 또는 직접 쓰기
    return (
      <main css={page}>
        <ScreenHeader title="문장 저장" onBack={goBack} />
        <h2 css={[heading, center]}>글자를 읽지 못했어요</h2>
        <p css={[small, center]} role="status" style={{ fontSize: 15 }}>
          글자가 또렷하게 나오게 다시 찍거나, 직접 쓸 수 있어요.
        </p>
        <div css={actions}>
          <Button size="large" display="full" onClick={goBack}>
            다시 찍기
          </Button>
          <Button size="large" display="full" variant="weak" color="dark" onClick={goWrite}>
            직접 쓸게요
          </Button>
        </div>
      </main>
    );
  }

  const hasMarks = segments.some((s) => s.marked);

  return (
    <main css={[page, twoButtons]}>
      <ScreenHeader title="문장 저장" onBack={goBack} />
      <h2 css={heading}>
        남길 문장을
        <br />
        눌러 주세요
      </h2>
      <div css={extract} role="group" aria-label="읽은 글">
        {segments.map((segment, index) => (
          <button
            key={`${segment.start}-${segment.end}`}
            type="button"
            css={sentence}
            aria-pressed={picked.has(index)}
            onClick={() => toggle(index)}
          >
            {segment.text}
            {index < segments.length - 1 ? ' ' : ''}
          </button>
        ))}
      </div>
      <p css={small} role="status">
        {tooLong
          ? `한 번에 ${MAX_QUOTE_LENGTH.toLocaleString('ko-KR')}자까지 저장할 수 있어요. 조각을 조금 줄여 주세요.`
          : hasMarks
            ? '파랗게 칠해진 문장이 고른 문장이에요. 밑줄이나 형광펜 부분을 먼저 골라 두었어요.'
            : '파랗게 칠해진 문장이 고른 문장이에요. 표시된 부분을 찾지 못해 직접 골라 주세요.'}
      </p>
      <div css={fixedBottom}>
        <Button size="large" display="full" onClick={next} disabled={!canProceed}>
          다음
        </Button>
        <Button size="large" display="full" variant="weak" color="dark" onClick={fix} disabled={tooLong}>
          글자 고치기
        </Button>
      </div>
    </main>
  );
}
