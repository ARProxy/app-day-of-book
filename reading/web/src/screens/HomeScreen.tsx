// D1 홈 — 시안 prototype.html 의 D1 을 따른다.
// 맨 위: 오늘 돌아온 문장(누르면 C1 곱씹기) / 알림 거절자에게만 찜하기 안내 / 최근 저장한 문장 / 설정 / 아래 고정 "+ 문장 저장"
import { css } from '@emotion/react';
import { Button, FixedBottomCTA, Loader, Text, TextButton } from '@toss/tds-mobile';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useHomeQuery } from '../api/queries';
import type { HomeResponse, TodayResponse } from '../api/types';
import { QuoteCard, formatSource, formatWork } from '../components/QuoteCard';
import { QuoteRow, quoteList } from '../components/QuoteRow';
import { endIntroSave, hasFinishedIntro } from '../lib/intro';
import { hasAskedNotification } from '../lib/notificationAsk';
import { routes, type QuoteScreenState } from '../app/routes';

const page = css`
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 8px 20px 120px;
`;

const header = css`
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const sectionTitle = css`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: -6px;
`;

const banner = css`
  display: flex;
  gap: 10px;
  align-items: flex-start;
  background: #e8f3ff;
  color: #1b64da;
  border-radius: 14px;
  padding: 12px 14px;
  font-size: 14px;
  line-height: 1.5;
  @media (prefers-color-scheme: dark) {
    background: #1f2a3d;
    color: #8ab4ff;
  }
`;

const centered = css`
  display: grid;
  place-items: center;
  gap: 12px;
  padding: 48px 0;
  text-align: center;
`;

export function HomeScreen() {
  const navigate = useNavigate();
  const home = useHomeQuery();

  // 처음 사용자(저장한 문장이 없고 첫 화면 A1~A4 를 끝내지 않음)는 A1 로 보낸다 (흐름도 "처음 → A1", lib/intro.ts).
  // 홈에 들어왔으면 A3 에서 시작한 "첫 저장 중" 표시는 끝난 것이다.
  const firstVisit = home.data !== undefined && home.data.recentQuotes.length === 0 && !hasFinishedIntro();
  useEffect(() => {
    if (firstVisit) navigate(routes.welcome, { replace: true });
    else endIntroSave();
  }, [firstVisit, navigate]);
  if (firstVisit) return null;

  return (
    <main css={page}>
      <header css={header}>
        <Text typography="t5" fontWeight="bold">
          문장일기
        </Text>
      </header>

      {home.isPending ? (
        <div css={centered} role="status" aria-live="polite">
          <Loader size="medium" />
          <Text typography="t6" color="#8b95a1">
            불러오는 중
          </Text>
        </div>
      ) : home.isError ? (
        <div css={centered} role="alert">
          <Text typography="t5" fontWeight="semibold">
            잠시 후 다시 열어 주세요
          </Text>
          <Button size="medium" variant="weak" onClick={() => void home.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <HomeBody data={home.data} onOpenToday={() => navigate(routes.today)} />
      )}

      <FixedBottomCTA onClick={() => navigate(routes.capture)}>+ 문장 저장</FixedBottomCTA>
    </main>
  );
}

function HomeBody({ data, onOpenToday }: { data: HomeResponse; onOpenToday: () => void }) {
  const navigate = useNavigate();
  // 시안 D1 메모 "알림을 거절한 사람에게만 보여요": 동의하지 않았고 + 동의 창을 본 적이 있는 사용자.
  // 아직 묻지 않은 사용자(첫 사용 흐름 전)에게는 보이지 않는다 (D-I5a 리뷰 권고 d, lib/notificationAsk.ts)
  const showBookmarkHint = !data.notification.notifyAgreed && hasAskedNotification();

  return (
    <>
      <TodayCard today={data.today} onPress={onOpenToday} />

      {showBookmarkHint ? (
        <div css={banner} data-testid="bookmark-hint">
          <span aria-hidden="true">☆</span>
          <span>
            알림 없이도 쉽게 돌아오려면 오른쪽 위 ⋯에서 <b>찜하기</b>를 눌러 두세요.
          </span>
        </div>
      ) : null}

      <div>
        <div css={sectionTitle}>
          <Text typography="t6" fontWeight="bold">
            최근 저장한 문장
          </Text>
          <TextButton size="small" variant="arrow" onClick={() => navigate(routes.books)}>
            책별로 보기
          </TextButton>
        </div>
        {data.recentQuotes.length === 0 ? (
          <div css={centered}>
            <Text typography="t6" color="#8b95a1">
              아직 저장한 문장이 없어요. 아래에서 첫 문장을 저장해 보세요.
            </Text>
          </div>
        ) : (
          <ul css={quoteList}>
            {data.recentQuotes.map((q) => (
              <QuoteRow
                key={q.id}
                quote={q}
                onPress={() => {
                  const state: QuoteScreenState = { from: routes.home };
                  navigate(routes.quote(q.id), { state });
                }}
              />
            ))}
          </ul>
        )}
      </div>

      <div css={sectionTitle}>
        <span />
        <TextButton size="small" variant="arrow" onClick={() => navigate(routes.settings)}>
          설정
        </TextButton>
      </div>
    </>
  );
}

function TodayCard({ today, onPress }: { today: TodayResponse | null; onPress: () => void }) {
  if (!today || today.kind === 'NONE') {
    return (
      <QuoteCard
        label="오늘 돌아온 문장"
        text="오늘은 돌아온 문장이 없어요."
        source="문장을 저장하면 내일 돌아와요"
      />
    );
  }
  if (today.kind === 'STARTER' && today.starter) {
    const s = today.starter;
    return (
      <QuoteCard
        label="오늘의 문장"
        text={s.text}
        source={`${formatWork(s.author, s.work)} · 눌러서 곱씹기 ›`}
        onPress={onPress}
      />
    );
  }
  if (today.quote) {
    const q = today.quote;
    const src = formatSource(q.book?.author, q.book?.title);
    if (today.kind === 'DONE') {
      return <QuoteCard label="오늘 곱씹은 문장" text={q.text} source={`${src} · 오늘은 끝났어요`} />;
    }
    return (
      <QuoteCard
        label="오늘 돌아온 문장"
        text={q.text}
        source={`${src} · 눌러서 곱씹기 ›`}
        onPress={onPress}
      />
    );
  }
  return <QuoteCard label="오늘 돌아온 문장" text="오늘은 돌아온 문장이 없어요." />;
}
