// B5 저장 완료 — 시안 prototype.html 의 B5 를 따른다.
// 뒤로 없음 · "문장 저장" / ✓ / "저장했어요 / 내일 다시 돌아와요" / 작은 글귀 카드(출처) / 입력칸 "지금 드는 생각이 있다면 한 줄 남겨도 돼요 (선택)" / CTA "완료"(홈)
// 글귀는 B4 에서 이미 저장됐다. 첫 생각은 "완료"를 누를 때 보내고, 실패해도 홈으로 갈 수 있다 (글귀는 남아 있다).
// 첫 사용 흐름의 A3 에서 저장을 시작했으면 "완료"는 홈 대신 A4(돌아올 시각)로 간다 (흐름도 "B5 → 처음이면 A4", lib/intro.ts).
import { css } from '@emotion/react';
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useFirstReflectionMutation } from '../api/queries';
import type { QuoteSummary } from '../api/types';
import { QuoteCard, formatSource } from '../components/QuoteCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { ThoughtInput } from '../components/ThoughtInput';
import { formatMonthDay, formatUntil, parseIsoDate } from '../lib/dates';
import { isIntroSaveInProgress } from '../lib/intro';
import { routes, type CaptureDoneState } from '../app/routes';
import { bigOk, center, heading, page, small } from './screenStyles';

const MAX_BODY_LENGTH = 1000; // 서버 ReflectionRequest.MAX_BODY_LENGTH

const stack = css`
  display: grid;
  gap: 8px;
`;

function readQuote(value: unknown): QuoteSummary | null {
  if (typeof value !== 'object' || value === null) return null;
  const q = (value as Partial<CaptureDoneState>).quote;
  if (!q || typeof q !== 'object' || typeof q.id !== 'number' || typeof q.text !== 'string') return null;
  return q;
}

/** "내일 다시 돌아와요" — 저장일 다음 날이 아니면(시간대 경계 등) 날짜를 그대로 적는다 */
function returnLine(nextReviewAt: string | null): string {
  const target = nextReviewAt ? parseIsoDate(nextReviewAt) : null;
  if (!target) return '내일 다시 돌아와요';
  const until = formatUntil(target);
  if (until === '내일') return '내일 다시 돌아와요';
  return `${formatMonthDay(target)}에 다시 돌아와요`;
}

export function CaptureDoneScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const quote = readQuote(location.state);

  useEffect(() => {
    if (!quote) navigate(routes.home, { replace: true });
  }, [quote, navigate]);

  if (!quote) return null;
  return <Done quote={quote} />;
}

function Done({ quote }: { quote: QuoteSummary }) {
  const navigate = useNavigate();
  const reflect = useFirstReflectionMutation(quote.id);
  const [body, setBody] = useState('');
  const trimmed = body.trim();
  const goHome = () =>
    navigate(isIntroSaveInProgress() ? routes.welcomeTime : routes.home, { replace: true });

  const finish = () => {
    if (reflect.isPending) return;
    if (trimmed.length === 0) {
      goHome();
      return;
    }
    reflect.mutate(trimmed, { onSuccess: goHome });
  };

  const source = [formatSource(quote.book?.author, quote.book?.title), quote.page ? `${quote.page}쪽` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <main css={page}>
      <ScreenHeader title="문장 저장" />
      <div css={bigOk} aria-hidden="true">
        ✓
      </div>
      <h2 css={[heading, center]}>
        저장했어요
        <br />
        {returnLine(quote.nextReviewAt)}
      </h2>
      <QuoteCard text={quote.text} source={source || undefined} />
      <div css={stack}>
        <ThoughtInput
          aria-label="첫 생각"
          placeholder="지금 드는 생각이 있다면 한 줄 남겨도 돼요 (선택)"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={MAX_BODY_LENGTH}
          disabled={reflect.isPending}
        />
        {reflect.isError ? (
          <p css={small} role="alert">
            생각은 저장하지 못했어요. 문장은 저장됐으니 내일 돌아오면 다시 남길 수 있어요.
          </p>
        ) : null}
      </div>
      <FixedBottomCTA onClick={reflect.isError ? goHome : finish} loading={reflect.isPending}>
        완료
      </FixedBottomCTA>
    </main>
  );
}
