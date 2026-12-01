import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeLatencyMs, fakeState, type FakeScenario } from '../fake/fakeApi';
import { fakeAgreement } from '../fake/fakeNotification';
import { clearIntro, hasFinishedIntro, isIntroSaveInProgress } from '../lib/intro';
import { clearNotificationAsked, hasAskedNotification } from '../lib/notificationAsk';
import { LegacyAppRoutes as AppRoutes } from './legacyRoutes';
import { Providers } from './Providers';

// 옛 화면(v0.2 A1~A4 → D1) 단위 테스트. 2026-12-01 홈이 home-v3 피드로 바뀌어 첫 사용자 → /welcome 리다이렉트는
// 실제 라우트(App.tsx)에서 빠졌고, 코드가 남아 있는 동안 legacyRoutes.tsx 로 검증한다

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

const A1_HEADING = /읽은 문장이\s*다시 돌아와요/;
const A3_HEADING = /요즘 마음에 남은\s*문장이 있어요\?/;
const A4_HEADING = /문장이 언제\s*돌아오면 좋을까요\?/;

/** 저장한 문장이 없는 새 사용자. 홈이 A1 로 보낸다 */
function renderNewUser() {
  return renderApp('/', { noRecentQuotes: true, todayKind: 'STARTER' });
}

describe('첫 사용자 흐름 A1 → A2 → A3 → A4 → (A5) → D1 (시안 prototype.html)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
    fakeAgreement.result = 'newAgreement';
    fakeAgreement.errorCode = null;
    clearNotificationAsked();
    clearIntro();
  });

  it('새 사용자는 홈에서 A1 로 가고, 체험 → 나중에 → 받을게요(동의)로 홈에 오면 알림이 켜져 있다', async () => {
    const user = userEvent.setup();
    renderNewUser();

    // D1(새 사용자) → A1
    expect(await screen.findByRole('heading', { name: A1_HEADING })).toBeInTheDocument();
    expect(screen.getByText(/마음에 남은 문장을 저장하면, 며칠 뒤 다시 찾아와요/)).toBeInTheDocument();
    expect(await screen.findByText(/별 하나에 추억과 별 하나에 사랑과/)).toBeInTheDocument();
    expect(screen.getByText('윤동주, 「별 헤는 밤」')).toBeInTheDocument();
    expect(screen.getByText('예시 문장')).toBeInTheDocument();
    expect(screen.getByText(/먼저 이 문장으로 한 번 곱씹어 볼까요\?/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();

    // A1 → A2
    await user.click(await screen.findByRole('button', { name: '이 문장 곱씹어 보기' }));
    expect(await screen.findByRole('heading', { name: '곱씹기' })).toBeInTheDocument();
    expect(await screen.findByText('요즘 별 하나에 붙이고 싶은 이름이 있나요?')).toBeInTheDocument();
    expect(screen.getByText('곱씹기 질문')).toBeInTheDocument();
    const save = await screen.findByRole('button', { name: '남기기' });
    expect(save).toBeDisabled();
    expect(screen.getByRole('button', { name: '건너뛰기' })).toBeEnabled();
    await user.type(screen.getByPlaceholderText('한 줄이면 충분해요'), '올해는 쉼이라는 이름을 붙이고 싶다.');
    await waitFor(() => expect(save).toBeEnabled());

    // A2 뒤로 → A1 → 다시 A2 (입력은 시안대로 유지하지 않는다)
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: A1_HEADING })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '이 문장 곱씹어 보기' }));
    await user.click(await screen.findByRole('button', { name: '건너뛰기' }));

    // A3
    expect(await screen.findByRole('heading', { name: A3_HEADING })).toBeInTheDocument();
    expect(
      screen.getByText('읽고 있는 책에서 한 문장만 넣어 보세요. 내일 다시 돌아와요.'),
    ).toBeInTheDocument();
    expect(screen.getByText('사진으로 찍기')).toBeInTheDocument();
    expect(screen.getByText('책 페이지를 찍으면 글자를 읽어 와요')).toBeInTheDocument();
    expect(screen.getByText('다른 방법으로')).toBeInTheDocument();
    expect(screen.getByText('앨범에서 고르거나 직접 써요')).toBeInTheDocument();

    // A3 뒤로 → A2 → 건너뛰기 → A3 → 나중에 → A4
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '곱씹기' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '건너뛰기' }));
    await user.click(await screen.findByRole('button', { name: '나중에 할게요' }));

    // A4
    expect(await screen.findByRole('heading', { name: A4_HEADING })).toBeInTheDocument();
    expect(screen.getByText('정한 시각에 하루 한 문장만 보내 드려요.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '출근길 · 7:30' })).toBeChecked();
    expect(screen.getByText(/매일 정한 시각에, 내가 저장한 글귀 1개를 알림으로 보내요/)).toBeInTheDocument();

    // A4 뒤로 → A3 → 나중에 → A4
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: A3_HEADING })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '나중에 할게요' }));
    await user.click(await screen.findByRole('radio', { name: '자기 전 · 22:30' }));

    // 받을게요 → (A5 토스 동의 창: 가짜는 바로 동의) → D1
    await user.click(await screen.findByRole('button', { name: '받을게요' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
    expect(screen.getByText('오늘의 문장')).toBeInTheDocument();
    expect(screen.queryByTestId('bookmark-hint')).not.toBeInTheDocument();
    expect(hasFinishedIntro()).toBe(true);
    expect(hasAskedNotification()).toBe(true);

    // 설정에 22:30 이 저장돼 있다
    await user.click(screen.getByRole('button', { name: '설정' }));
    expect(await screen.findByText('매일 오후 10:30')).toBeInTheDocument();
  });

  it('A4 괜찮아요 → 홈. 찜하기 안내가 보이고 다시 A1 로 가지 않는다', async () => {
    const user = userEvent.setup();
    renderApp('/welcome/time', { noRecentQuotes: true, todayKind: 'STARTER' });

    await user.click(await screen.findByRole('button', { name: '괜찮아요' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
    expect(screen.getByText(/아직 저장한 문장이 없어요/)).toBeInTheDocument();
    expect(screen.getByTestId('bookmark-hint')).toHaveTextContent('찜하기');
    expect(hasFinishedIntro()).toBe(true);
  });

  it('A4 에서 동의를 거절하면 A4 에 남아 문구만 보이고, 괜찮아요로 나갈 수 있다', async () => {
    const user = userEvent.setup();
    fakeAgreement.result = 'agreementRejected';
    renderApp('/welcome/time', { noRecentQuotes: true });

    await user.click(await screen.findByRole('button', { name: '받을게요' }));
    expect(await screen.findByRole('status')).toHaveTextContent('알림 없이도 쓸 수 있어요');
    expect(screen.getByRole('heading', { name: A4_HEADING })).toBeInTheDocument();
    expect(hasFinishedIntro()).toBe(false);

    await user.click(screen.getByRole('button', { name: '괜찮아요' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
  });

  it('A3 "다른 방법으로" → B1(뒤로는 A3) → 직접 쓰기 → 저장 → B5 완료 → A4', async () => {
    const user = userEvent.setup();
    renderApp('/welcome/save', { noRecentQuotes: true });

    await user.click(await screen.findByText('다른 방법으로'));
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();
    expect(isIntroSaveInProgress()).toBe(true);

    // B1 뒤로 → A3 → 다시 B1
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: A3_HEADING })).toBeInTheDocument();
    await user.click(await screen.findByText('다른 방법으로'));

    // B1 → B3m → B4 → B5
    await user.click(await screen.findByText('직접 쓰기'));
    const next = await screen.findByRole('button', { name: '다음' });
    await user.type(screen.getByPlaceholderText('마음에 남은 문장'), '산에는 꽃 피네 꽃이 피네.');
    await waitFor(() => expect(next).toBeEnabled());
    await user.click(next);
    expect(await screen.findByRole('heading', { name: '어느 책의 문장이에요?' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '책 없이 저장할게요' }));
    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();

    // B5 완료 → A4 (처음이면). 끝내면 홈에 저장한 문장이 보인다
    await user.click(await screen.findByRole('button', { name: '완료' }));
    expect(await screen.findByRole('heading', { name: A4_HEADING })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: '괜찮아요' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
    expect(screen.getByText(/산에는 꽃 피네 꽃이 피네\./)).toBeInTheDocument();
    expect(isIntroSaveInProgress()).toBe(false);
  });

  it('A3 "사진으로 찍기"는 B2(글자 추출)를 거쳐 B3(문장 고르기)로 간다', async () => {
    const user = userEvent.setup();
    renderApp('/welcome/save', { noRecentQuotes: true });

    await user.click(await screen.findByText('사진으로 찍기'));
    expect(await screen.findByRole('heading', { name: /남길 문장을\s*눌러 주세요/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다음' })).toBeInTheDocument();
  });

  it('첫 화면을 끝낸 사용자와 문장이 있는 사용자는 홈이 A1 로 보내지 않는다', async () => {
    renderApp('/', {});
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: A1_HEADING })).not.toBeInTheDocument();
  });

  it('A1 은 예시 문장을 불러오지 못하면 다시 시도와 내 문장 저장으로 가는 길을 보여 준다', async () => {
    const user = userEvent.setup();
    renderApp('/welcome', { failAll: true });

    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 열어 주세요');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '내 문장부터 저장하기' }));
    expect(await screen.findByRole('heading', { name: A3_HEADING })).toBeInTheDocument();
  });
});
