// C1 오늘의 문장 — 시안 prototype.html 의 C1 을 따른다.
// 뒤로 ‹ · "오늘의 문장" / 배지 "세 번째로 돌아온 문장 · 3주 전 저장" / 글귀 카드(출처 · 12쪽) / "천천히 한 번 더 읽어 보세요." / CTA "곱씹기"
// 알림 딥링크가 바로 여기로 들어온다. 시안에 없는 상태(이미 마침·시작 문장·없음·오류)는 막다른 곳이 되지 않게 홈으로 가는 길을 둔다.
import { Badge, FixedBottomCTA } from '@toss/tds-mobile';
import { useNavigate } from 'react-router';
import { useTodayQuery } from '../api/queries';
import type { TodayResponse } from '../api/types';
import { QuoteCard, formatSource, formatWork } from '../components/QuoteCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { formatAgo, formatOrdinal, parseIsoDate } from '../lib/dates';
import { routes } from '../app/routes';
import { page, small } from './screenStyles';

export function TodayScreen() {
  const navigate = useNavigate();
  const today = useTodayQuery();
  const goHome = () => navigate(routes.home, { replace: true });

  return (
    <main css={page}>
      <ScreenHeader title="오늘의 문장" onBack={goHome} />
      {today.isPending ? (
        <LoadingView />
      ) : today.isError ? (
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="오늘의 문장을 불러오지 못했어요."
          onRetry={() => void today.refetch()}
          onHome={goHome}
        />
      ) : (
        <TodayBody data={today.data} onReflect={() => navigate(routes.reflect)} onHome={goHome} />
      )}
    </main>
  );
}

function TodayBody({
  data,
  onReflect,
  onHome,
}: {
  data: TodayResponse;
  onReflect: () => void;
  onHome: () => void;
}) {
  if (data.kind === 'STARTER' && data.starter) {
    const s = data.starter;
    return (
      <>
        <Badge size="small" variant="weak" color="blue">
          처음 만나는 문장
        </Badge>
        <QuoteCard text={s.text} source={formatWork(s.author, s.work)} size="large" />
        <p css={small}>천천히 한 번 더 읽어 보세요.</p>
        <FixedBottomCTA onClick={onReflect}>곱씹기</FixedBottomCTA>
      </>
    );
  }

  if (!data.quote) {
    return (
      <MessageView
        title="오늘은 돌아온 문장이 없어요"
        description="문장을 저장하면 내일 돌아와요."
        onHome={onHome}
      />
    );
  }

  const q = data.quote;
  const created = parseIsoDate(q.createdAt);
  const source = [formatSource(q.book?.author, q.book?.title), q.page ? `${q.page}쪽` : '']
    .filter(Boolean)
    .join(' · ');

  if (data.kind === 'DONE') {
    return (
      <>
        <Badge size="small" variant="weak" color="elephant">
          오늘의 곱씹기를 마친 문장
        </Badge>
        <QuoteCard text={q.text} source={source} size="large" />
        <p css={small}>오늘은 끝났어요. 다음에 돌아오면 다시 곱씹어요.</p>
        <FixedBottomCTA onClick={onHome}>홈으로</FixedBottomCTA>
      </>
    );
  }

  const badge = [
    `${formatOrdinal(q.reviewCount + 1)}로 돌아온 문장`,
    created ? `${formatAgo(created)} 저장` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <Badge size="small" variant="weak" color="blue">
        {badge}
      </Badge>
      <QuoteCard text={q.text} source={source} size="large" />
      <p css={small}>천천히 한 번 더 읽어 보세요.</p>
      <FixedBottomCTA onClick={onReflect}>곱씹기</FixedBottomCTA>
    </>
  );
}
