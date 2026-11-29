// B3m 직접 쓰기 — 시안 prototype.html 의 B3m 을 따른다.
// 뒤로 ‹(B1) · "문장 저장" / "문장을 적어 주세요" / 입력칸 "마음에 남은 문장" / CTA "다음"(B4)
// B3 "글자 고치기"로 들어오면 고른 글이 채워져 있고(같은 화면, 새 화면 없음 — design/decisions.md D-E8),
// 그때 저장되는 inputType 은 MANUAL 이 아니라 B3 의 PHOTO/SCREENSHOT 그대로다.
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ScreenHeader } from '../components/ScreenHeader';
import { ThoughtInput } from '../components/ThoughtInput';
import type { InputType } from '../api/types';
import { routes, type CaptureDraft, type CaptureWriteState } from '../app/routes';
import { heading, page, small } from './screenStyles';

/** 서버 QuoteCreateRequest.MAX_TEXT_LENGTH */
export const MAX_QUOTE_LENGTH = 2000;

function readState(value: unknown): Required<CaptureWriteState> {
  if (typeof value !== 'object' || value === null) return { text: '', inputType: 'MANUAL' };
  const v = value as Partial<CaptureWriteState>;
  const text = typeof v.text === 'string' ? v.text : '';
  const inputType: InputType =
    v.inputType === 'PHOTO' || v.inputType === 'SCREENSHOT' ? v.inputType : 'MANUAL';
  return { text, inputType };
}

export function CaptureWriteScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [initial] = useState(() => readState(location.state));
  const [text, setText] = useState(initial.text);
  const trimmed = text.trim();
  // B3(CaptureSelectScreen)와 같은 규칙: 상한을 넘어도 잘라내지 않고, 안내 + "다음" 비활성 (design/b4-check.md 1.2)
  const tooLong = trimmed.length > MAX_QUOTE_LENGTH;
  const canNext = trimmed.length > 0 && !tooLong;

  const next = () => {
    if (!canNext) return;
    const state: CaptureDraft = { text: trimmed, inputType: initial.inputType };
    navigate(routes.captureBook, { state });
  };

  return (
    <main css={page}>
      <ScreenHeader title="문장 저장" onBack={() => navigate(routes.capture)} />
      <h2 css={heading}>문장을 적어 주세요</h2>
      <ThoughtInput
        aria-label="직접 쓴 문장"
        placeholder="마음에 남은 문장"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {tooLong ? (
        <p css={small} role="status">
          한 번에 {MAX_QUOTE_LENGTH.toLocaleString('ko-KR')}자까지 저장할 수 있어요. 지금{' '}
          {trimmed.length.toLocaleString('ko-KR')}자예요.
        </p>
      ) : null}
      <FixedBottomCTA onClick={next} disabled={!canNext}>
        다음
      </FixedBottomCTA>
    </main>
  );
}
