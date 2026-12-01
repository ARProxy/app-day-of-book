import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeLatencyMs, fakeState, type FakeScenario } from '../fake/fakeApi';
import { fakeAgreement } from '../fake/fakeNotification';
import { clearIntro, hasFinishedIntro, markIntroFinished } from '../lib/intro';
import { clearNotificationAsked, hasAskedNotification } from '../lib/notificationAsk';
import { LegacyAppRoutes as AppRoutes } from './legacyRoutes';
import { Providers } from './Providers';

// 옛 화면(v0.2 D1 → D2~D4) 단위 테스트. 2026-12-01 홈이 home-v3 피드로 바뀌어 옛 홈은 실제 라우트(App.tsx)에서 빠졌고,
// 코드가 남아 있는 동안 legacyRoutes.tsx 로 검증한다 (D2~D4 자체는 새 라우트에도 주소로 남아 있다)

function renderApp(initialPath = '/', scenario: Partial<FakeScenario> = {}) {
  fakeState.reset(scenario);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Providers queryClient={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </Providers>,
  );
}

describe('둘러보기·설정 D1 → D2 → D3 → D4 (시안 prototype.html)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
    fakeAgreement.result = 'newAgreement';
    fakeAgreement.errorCode = null;
    clearNotificationAsked();
    clearIntro();
  });

  it('홈 → 문장 줄(D2) → 뒤로 → 책별로 보기(D3) → 책 → 문장(D2) → 뒤로 → 뒤로 → 홈 → 설정(D4) → 뒤로 → 홈', async () => {
    const user = userEvent.setup();
    renderApp();

    // D1 → D2: 홈 목록의 첫 줄(오늘의 문장). 글귀 카드에도 같은 문장이 있어 줄 아래 설명으로 찾는다
    await user.click(await screen.findByText(/님의 침묵 · 생각 3개/));
    expect(await screen.findByRole('heading', { name: '문장 일기' })).toBeInTheDocument();
    expect(await screen.findByText('한용운, 『님의 침묵』 · 12쪽')).toBeInTheDocument();
    expect(screen.getByText('이 문장에 남긴 생각')).toBeInTheDocument();
    expect(screen.getByText('이별 이야기인 줄 알았는데 이상하게 희망적이다.')).toBeInTheDocument();
    expect(screen.getByText('이직하면서 헤어진 팀 사람들이 생각났다.')).toBeInTheDocument();
    expect(screen.getByText(/다음에 돌아오는 날:/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '문장 고치기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '삭제' })).toBeInTheDocument();

    // D2 뒤로 → D1
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();

    // D1 → D3
    await user.click(screen.getByRole('button', { name: '책별로 보기' }));
    expect(await screen.findByRole('heading', { name: '책별로 보기' })).toBeInTheDocument();
    expect(await screen.findByText('님의 침묵')).toBeInTheDocument();
    expect(screen.getByText('한용운 · 문장 1개')).toBeInTheDocument();
    expect(screen.getByText('하늘과 바람과 별과 시')).toBeInTheDocument();
    expect(screen.getByText('진달래꽃')).toBeInTheDocument();
    expect(screen.getByText('날개')).toBeInTheDocument();
    expect(screen.getByText('이상 · 문장 1개')).toBeInTheDocument();

    // D3 → 책의 문장 목록 → D2
    await user.click(screen.getByText('진달래꽃'));
    expect(await screen.findByRole('heading', { name: '진달래꽃' })).toBeInTheDocument();
    await user.click(await screen.findByText(/나 보기가 역겨워 가실 때에는/));
    expect(await screen.findByRole('heading', { name: '문장 일기' })).toBeInTheDocument();
    expect(await screen.findByText('보내 주는 쪽이 더 어른이다.')).toBeInTheDocument();

    // D2 뒤로 → 책의 문장 목록 → 뒤로 → D3 → 뒤로 → D1
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '진달래꽃' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '책별로 보기' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();

    // D1 → D4 → 뒤로 → D1
    await user.click(screen.getByRole('button', { name: '설정' }));
    expect(await screen.findByRole('heading', { name: '설정' })).toBeInTheDocument();
    expect(await screen.findByText('문장이 돌아오는 알림')).toBeInTheDocument();
    expect(screen.getByText('돌아올 시각 바꾸기')).toBeInTheDocument();
    expect(screen.getByText('내 문장 모두 지우기')).toBeInTheDocument();
    expect(
      screen.getByText('지금은 로그인 없이 이 기기에만 저장돼요. 기기를 바꾸면 문장이 옮겨지지 않아요.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/준비 중/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
  });

  it('D2 에서 문장을 고치면 카드와 홈 목록이 바뀐다', async () => {
    const user = userEvent.setup();
    renderApp('/quotes/104', {});

    await user.click(await screen.findByRole('button', { name: '문장 고치기' }));
    const input = screen.getByLabelText('문장 고치기');
    expect(input).toHaveValue('한 번만 더 날아 보자꾸나.');
    await user.clear(input);
    await user.type(input, '날자. 날자. 한 번만 더 날자꾸나.');
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByText('날자. 날자. 한 번만 더 날자꾸나.')).toBeInTheDocument();
    expect(screen.queryByLabelText('문장 고치기')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByText(/날자\. 날자\. 한 번만 더 날자꾸나\./)).toBeInTheDocument();
  });

  it('D2 삭제는 한 번 더 묻고, 지우면 홈 목록에서 사라진다', async () => {
    const user = userEvent.setup();
    renderApp('/quotes/104', {});

    await user.click(await screen.findByRole('button', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '문장 삭제' });
    expect(within(dialog).getByText('이 문장과 남긴 생각이 모두 지워져요.')).toBeInTheDocument();

    // 취소하면 그대로
    await user.click(within(dialog).getByRole('button', { name: '취소' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('한 번만 더 날아 보자꾸나.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '삭제' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: '지우기' }));

    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
    await screen.findByText(/님의 침묵 · 생각 3개/);
    expect(screen.queryByText(/한 번만 더 날아 보자꾸나/)).not.toBeInTheDocument();
  });

  it('없는 문장 주소는 홈으로 가는 길을 보여 준다 (막다른 곳 없음)', async () => {
    const user = userEvent.setup();
    renderApp('/quotes/9999');
    expect(await screen.findByRole('alert')).toHaveTextContent('문장을 찾을 수 없어요');
    await user.click(screen.getByRole('button', { name: '홈으로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
  });

  it('D3 는 문장이 없을 때 빈 상태, 실패하면 다시 시도를 보여 준다', async () => {
    renderApp('/books', { noRecentQuotes: true });
    expect(await screen.findByText('아직 저장한 문장이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '홈으로' })).toBeInTheDocument();

    renderApp('/books', { failAll: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 열어 주세요');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('D4 알림 스위치: 켜면 동의 창을 거쳐 기본 시각으로 켜지고, 끄면 꺼진다', async () => {
    const user = userEvent.setup();
    renderApp('/settings', { notifyAgreed: false });

    const toggle = await screen.findByRole('switch', { name: '문장이 돌아오는 알림' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('꺼져 있어요')).toBeInTheDocument();

    await user.click(toggle);
    expect(await screen.findByText('매일 오전 7:30')).toBeInTheDocument();
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'));
    expect(hasAskedNotification()).toBe(true);

    await user.click(toggle);
    expect(await screen.findByText('꺼져 있어요')).toBeInTheDocument();
  });

  it('D4 알림 켜기에서 동의를 거절하면 꺼진 채로 안내만 보인다', async () => {
    const user = userEvent.setup();
    fakeAgreement.result = 'agreementRejected';
    renderApp('/settings', { notifyAgreed: false });

    await user.click(await screen.findByRole('switch', { name: '문장이 돌아오는 알림' }));
    expect(await screen.findByRole('status')).toHaveTextContent('알림 없이도 쓸 수 있어요');
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    expect(hasAskedNotification()).toBe(true);
  });

  it('D4 → 돌아올 시각 바꾸기 → 칩을 고르고 저장 → D4 에 새 시각이 보인다', async () => {
    const user = userEvent.setup();
    renderApp('/settings', { notifyAgreed: true });

    expect(await screen.findByText('매일 오후 9:00')).toBeInTheDocument();
    await user.click(screen.getByText('돌아올 시각 바꾸기'));
    expect(
      await screen.findByRole('heading', { name: /문장이 언제\s*돌아오면 좋을까요\?/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('정한 시각에 하루 한 문장만 보내 드려요.')).toBeInTheDocument();
    // 21:00 은 미리 정한 시각이 아니라 "직접 고르기"가 선택돼 있다
    expect(screen.getByRole('radio', { name: '직접 고르기' })).toBeChecked();
    expect(screen.getByLabelText('시각 직접 고르기')).toHaveValue('21:00');

    await user.click(screen.getByRole('radio', { name: '자기 전 · 22:30' }));
    expect(screen.queryByLabelText('시각 직접 고르기')).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '저장' }));

    // 시각 화면의 제목도 "설정"이라 D4 에만 있는 알림 시각 문구로 돌아왔는지 확인한다
    expect(await screen.findByText('매일 오후 10:30')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '설정' })).toBeInTheDocument();
    expect(screen.getByText('돌아올 시각 바꾸기')).toBeInTheDocument();

    // 시각 화면의 뒤로 ‹ 는 D4
    await user.click(screen.getByText('돌아올 시각 바꾸기'));
    await user.click(await screen.findByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '설정' })).toBeInTheDocument();
  });

  it('알림이 꺼진 채 시각을 저장하면 동의 창을 거쳐 켜진다', async () => {
    const user = userEvent.setup();
    renderApp('/settings/time', { notifyAgreed: false });

    await user.click(await screen.findByRole('radio', { name: '점심 · 12:30' }));
    await user.click(await screen.findByRole('button', { name: '저장하고 알림 받기' }));
    expect(await screen.findByText('매일 오후 12:30')).toBeInTheDocument();
  });

  it('D4 내 문장 모두 지우기는 한 번 더 묻고, 지우면 새 사용자처럼 첫 화면(A1)으로 간다', async () => {
    const user = userEvent.setup();
    markIntroFinished();
    renderApp('/settings');

    await user.click(await screen.findByText('내 문장 모두 지우기'));
    const dialog = await screen.findByRole('alertdialog', { name: '내 문장 모두 지우기' });
    expect(
      within(dialog).getByText('저장한 문장과 생각이 모두 지워져요. 되돌릴 수 없어요.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '모두 지우기' }));

    // 홈이 "저장한 문장 없음 + 첫 화면 안 봄"을 보고 A1 로 보낸다
    expect(await screen.findByRole('heading', { name: /읽은 문장이\s*다시 돌아와요/ })).toBeInTheDocument();
    expect(hasFinishedIntro()).toBe(false);
  });

  it('D4 불러오기에 실패하면 다시 시도와 홈 버튼을 보여 준다', async () => {
    renderApp('/settings', { failAll: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 열어 주세요');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '홈으로' })).toBeInTheDocument();
  });
});
