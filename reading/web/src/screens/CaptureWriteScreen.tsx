// B3m 직접 쓰기 — 시안 prototype.html 의 B3m 을 따른다.
// 뒤로 ‹(B1) · "문장 저장" / "문장을 적어 주세요" / 입력칸 "마음에 남은 문장" / CTA "다음"(B4)
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ScreenHeader } from '../components/ScreenHeader';
import { ThoughtInput } from '../components/ThoughtInput';
import { routes, type CaptureDraft, type CaptureWriteState } from '../app/routes';
import { heading, page, small } from './screenStyles';

/** 서버 QuoteCreateRequest.MAX_TEXT_LENGTH */
export const MAX_QUOTE_LENGTH = 2000;

function readInitialText(value: unknown): string {
  if (typeof value !== 'object' || value === null) return '';
  const text = (value as Partial<CaptureWriteState>).text;
  return typeof text === 'string' ? text : '';
}

export function CaptureWriteScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [text, setText] = useState(() => readInitialText(location.state));
  const trimmed = text.trim();

  const next = () => {
    if (trimmed.length === 0) return;
    const state: CaptureDraft = { text: trimmed, inputType: 'MANUAL' };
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
        maxLength={MAX_QUOTE_LENGTH}
      />
      {text.length >= MAX_QUOTE_LENGTH ? (
        <p css={small} role="status">
          한 번에 {MAX_QUOTE_LENGTH.toLocaleString('ko-KR')}자까지 저장할 수 있어요.
        </p>
      ) : null}
      <FixedBottomCTA onClick={next} disabled={trimmed.length === 0}>
        다음
      </FixedBottomCTA>
    </main>
  );
}
