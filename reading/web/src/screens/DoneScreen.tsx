// C4 오늘 끝 — 시안 prototype.html 의 C4 를 따른다.
// 뒤로 없음 · "곱씹기" / ✓ / "오늘의 곱씹기를 마쳤어요" / "이 문장은 3주 뒤, 12월 14일에 다시 돌아와요." / CTA "홈으로"
// 시안의 "배너 광고 자리"는 광고 그룹 ID(콘솔 발급)와 TossAds 어댑터가 아직 없어 이번 조각에서는 그리지 않는다.
// 설계대로 광고가 없을 때는 영역을 접어 빈 칸을 남기지 않는다 (frontend-stack.md 2절 C4 행).
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ScreenHeader } from '../components/ScreenHeader';
import { formatMonthDay, formatUntil, parseIsoDate } from '../lib/dates';
import { routes, type DoneState } from '../app/routes';
import { bigOk, center, heading, page, paragraph } from './screenStyles';

function isDoneState(value: unknown): value is DoneState {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as DoneState;
  return v.kind === 'starter' || (v.kind === 'quote' && typeof v.nextReviewAt === 'string');
}

export function DoneScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = isDoneState(location.state) ? location.state : null;
  const goHome = () => navigate(routes.home, { replace: true });

  useEffect(() => {
    if (!state) navigate(routes.home, { replace: true });
  }, [state, navigate]);

  if (!state) return null;

  return (
    <main css={page}>
      <ScreenHeader title="곱씹기" />
      <div css={bigOk} aria-hidden="true">
        ✓
      </div>
      <h2 css={[heading, center]}>오늘의 곱씹기를 마쳤어요</h2>
      <p css={[paragraph, center]}>
        <ReturnSentence state={state} />
      </p>
      <FixedBottomCTA onClick={goHome}>홈으로</FixedBottomCTA>
    </main>
  );
}

function ReturnSentence({ state }: { state: DoneState }) {
  if (state.kind === 'starter') {
    return <>내 문장을 저장하면 내일부터 그 문장이 돌아와요.</>;
  }
  const target = parseIsoDate(state.nextReviewAt);
  if (!target) return <>이 문장은 다음에 다시 돌아와요.</>;
  return (
    <>
      이 문장은{' '}
      <b>
        {formatUntil(target)}, {formatMonthDay(target)}
      </b>
      에 다시 돌아와요.
    </>
  );
}
