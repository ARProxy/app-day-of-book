import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { Providers } from '../app/Providers';
import { fakeLatencyMs, fakeState, type FakeScenario } from '../fake/fakeApi';
import { clearIntro, markIntroFinished } from '../lib/intro';
import { clearNotificationAsked, markNotificationAsked } from '../lib/notificationAsk';
import { HomeScreen } from './HomeScreen';

// 테스트 환경에는 VITE_API_BASE_URL 이 없으므로 src/api/client.ts 가 가짜 데이터를 고른다.

function renderHome(scenario: Partial<FakeScenario> = {}) {
  fakeState.reset(scenario);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Providers queryClient={client}>
      <MemoryRouter initialEntries={['/']}>
        <HomeScreen />
      </MemoryRouter>
    </Providers>,
  );
}

// 옛 홈(v0.2 D1) 단위 테스트. 2026-12-01 `/` 는 FeedHomeScreen(home-v3)으로 바뀌었고 이 화면은 라우트에서 빠졌다 (코드는 남김)
describe('옛 D1 홈 (v0.2, 라우트에서 빠짐)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
    clearNotificationAsked();
    clearIntro();
  });

  it('오늘 돌아온 문장과 최근 문장, 저장 버튼을 보여 준다', async () => {
    renderHome();

    expect(await screen.findByText('오늘 돌아온 문장')).toBeInTheDocument();
    expect(screen.getByText(/우리는 만날 때에 떠날 것을 염려하는 것과 같이/)).toBeInTheDocument();
    expect(screen.getByText(/한용운, 『님의 침묵』 · 눌러서 곱씹기/)).toBeInTheDocument();

    expect(screen.getByText('최근 저장한 문장')).toBeInTheDocument();
    expect(screen.getByText(/별 하나에 추억과/)).toBeInTheDocument();
    expect(screen.getByText(/하늘과 바람과 별과 시 · 생각 1개 · 내일 돌아와요/)).toBeInTheDocument();

    expect(screen.getByRole('button', { name: '+ 문장 저장' })).toBeInTheDocument();
  });

  describe('오늘의 문장 카드 분기 (TodayResponse.kind)', () => {
    it('DONE: "오늘 곱씹은 문장"으로 보이고 누를 수 없다', async () => {
      renderHome({ todayKind: 'DONE' });
      expect(await screen.findByText('오늘 곱씹은 문장')).toBeInTheDocument();
      expect(screen.getByText(/오늘은 끝났어요/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /눌러서 곱씹기/ })).not.toBeInTheDocument();
    });

    it('STARTER: 시작 묶음 문장을 "오늘의 문장"으로 보여 주고 누를 수 있다', async () => {
      renderHome({ todayKind: 'STARTER' });
      expect(await screen.findByText('오늘의 문장')).toBeInTheDocument();
      expect(screen.getByText(/별 헤는 밤/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /눌러서 곱씹기/ })).toBeInTheDocument();
    });

    it('NONE: 돌아온 문장이 없다고 알려 준다', async () => {
      renderHome({ todayKind: 'NONE' });
      expect(await screen.findByText('오늘은 돌아온 문장이 없어요.')).toBeInTheDocument();
      expect(screen.getByText('문장을 저장하면 내일 돌아와요')).toBeInTheDocument();
    });
  });

  it('첫 화면을 끝낸 사용자에게 저장한 문장이 없으면 첫 저장을 권한다', async () => {
    markIntroFinished();
    renderHome({ noRecentQuotes: true });
    expect(await screen.findByText(/아직 저장한 문장이 없어요/)).toBeInTheDocument();
    expect(screen.queryByText(/별 하나에 추억과/)).not.toBeInTheDocument();
  });

  it('불러오기에 실패하면 다시 시도 버튼을 보여 준다', async () => {
    renderHome({ failAll: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 열어 주세요');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  describe('찜하기 안내 (알림을 거절한 사람에게만)', () => {
    it('동의 창을 보고 거절한 사용자에게 보인다', async () => {
      markNotificationAsked();
      renderHome({ notifyAgreed: false });
      await screen.findByText('오늘 돌아온 문장');
      expect(screen.getByTestId('bookmark-hint')).toHaveTextContent('찜하기');
    });

    it('아직 묻지 않은 사용자에게는 보이지 않는다', async () => {
      renderHome({ notifyAgreed: false });
      await screen.findByText('오늘 돌아온 문장');
      expect(screen.queryByTestId('bookmark-hint')).not.toBeInTheDocument();
    });

    it('동의한 사용자에게는 보이지 않는다', async () => {
      markNotificationAsked();
      renderHome({ notifyAgreed: true });
      await screen.findByText('오늘 돌아온 문장');
      expect(screen.queryByTestId('bookmark-hint')).not.toBeInTheDocument();
    });
  });
});
