// C3 N주 전의 나 — 시안 prototype.html 의 C3 를 따른다.
// 뒤로 ‹ · "곱씹기" / 제목 "3주 전의 나는 이렇게 읽었어요" / 타임라인(처음 저장한 날 · 하루 뒤 · 사흘 뒤 · 오늘) / CTA "다음"
// 시안 메모 "두 번째로 돌아온 문장부터 보인다": 예전 생각이 없으면 이 화면을 건너뛰고 C4 로 간다.
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useQuoteQuery } from '../api/queries';
import type { QuoteDetailResponse } from '../api/types';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { Timeline, type TimelineEntry } from '../components/Timeline';
import { dayDiff, formatAgoRounded, formatElapsedLabel, formatMonthDay, parseIsoDate } from '../lib/dates';
import { routes, type DoneState, type TimelineState } from '../app/routes';
import { heading, page } from './screenStyles';

function isTimelineState(value: unknown): value is TimelineState {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as TimelineState).quoteId === 'number' &&
    typeof (value as TimelineState).nextReviewAt === 'string'
  );
}

export function TimelineScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = isTimelineState(location.state) ? location.state : null;
  const detail = useQuoteQuery(state?.quoteId ?? null);
  const goHome = () => navigate(routes.home, { replace: true });

  // 새로 고침·딥링크로 결과 없이 열리면 홈으로 (막다른 곳 금지)
  useEffect(() => {
    if (!state) navigate(routes.home, { replace: true });
  }, [state, navigate]);

  const nextReviewAt = state?.nextReviewAt ?? null;
  const goDone = () => {
    if (nextReviewAt === null) return;
    const done: DoneState = { kind: 'quote', nextReviewAt };
    navigate(routes.done, { state: done, replace: true });
  };

  // 예전 생각이 하나도 없으면(첫 번째로 돌아온 문장) 비교할 것이 없어 C4 로.
  // 의존성에 쓰는 값은 모두 원시값(number·string)이라 렌더마다 새로 만들어지는 함수 없이 한 번만 실행된다
  const pastCount = detail.data ? countPast(detail.data, state?.todayBody ?? null) : null;
  useEffect(() => {
    if (pastCount !== 0 || nextReviewAt === null) return;
    const done: DoneState = { kind: 'quote', nextReviewAt };
    navigate(routes.done, { state: done, replace: true });
  }, [pastCount, nextReviewAt, navigate]);

  if (!state) return null;

  return (
    <main css={page}>
      <ScreenHeader title="곱씹기" onBack={() => navigate(routes.today, { replace: true })} />
      {detail.isPending ? (
        <LoadingView />
      ) : detail.isError ? (
        <MessageView
          role="alert"
          title="예전 생각을 불러오지 못했어요"
          description="오늘 남긴 생각은 저장됐어요."
          onRetry={() => void detail.refetch()}
          onHome={goHome}
        >
          <FixedBottomCTA onClick={goDone}>다음</FixedBottomCTA>
        </MessageView>
      ) : pastCount === 0 ? (
        <LoadingView />
      ) : (
        <TimelineBody detail={detail.data} todayBody={state.todayBody} onNext={goDone} />
      )}
    </main>
  );
}

/** 오늘 쓴 생각(서버가 타임라인 끝에 붙여 준 것)을 뺀 예전 생각의 수 */
function countPast(detail: QuoteDetailResponse, todayBody: string | null): number {
  const now = new Date();
  return detail.reflections.filter((r) => {
    const at = parseIsoDate(r.createdAt);
    const isToday = at ? dayDiff(at, now) === 0 : false;
    return !(isToday && todayBody !== null && r.body === todayBody);
  }).length;
}

function TimelineBody({
  detail,
  todayBody,
  onNext,
}: {
  detail: QuoteDetailResponse;
  todayBody: string | null;
  onNext: () => void;
}) {
  const now = new Date();
  const created = parseIsoDate(detail.quote.createdAt) ?? now;

  const past: TimelineEntry[] = detail.reflections
    .filter((r) => {
      const at = parseIsoDate(r.createdAt);
      const isToday = at ? dayDiff(at, now) === 0 : false;
      return !(isToday && todayBody !== null && r.body === todayBody);
    })
    .map((r) => {
      const at = parseIsoDate(r.createdAt) ?? now;
      return {
        key: r.id,
        label: `${formatMonthDay(at)} · ${formatElapsedLabel(dayDiff(created, at))}`,
        body: r.body,
      };
    });

  const entries: TimelineEntry[] = [
    ...past,
    { key: 'today', label: '오늘', body: todayBody ?? '오늘은 생각을 건너뛰었어요.', now: true },
  ];

  return (
    <>
      <h2 css={heading}>
        {formatAgoRounded(created, now)}의 나는
        <br />
        이렇게 읽었어요
      </h2>
      <Timeline entries={entries} />
      <FixedBottomCTA onClick={onNext}>다음</FixedBottomCTA>
    </>
  );
}
