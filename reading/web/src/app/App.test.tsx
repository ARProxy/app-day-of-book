import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeLatencyMs, fakeState, type FakeScenario } from '../fake/fakeApi';
import { LegacyAppRoutes as AppRoutes } from './legacyRoutes';
import { Providers } from './Providers';

// 옛 화면(v0.2 D1·C1~C4) 단위 테스트. 2026-12-01 홈이 home-v3 피드로 바뀌어 이 흐름은 실제 라우트(App.tsx)에서 빠졌고,
// 코드가 남아 있는 동안 legacyRoutes.tsx 로 검증한다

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

describe('곱씹기 흐름 D1 → C1 → C2 → C3 → C4 → D1 (시안 prototype.html)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
  });

  it('홈의 오늘 문장을 눌러 생각을 남기고 홈으로 돌아오면 오늘 곱씹은 문장으로 바뀐다', async () => {
    const user = userEvent.setup();
    renderApp();

    // D1 홈 → C1
    await user.click(await screen.findByRole('button', { name: /눌러서 곱씹기/ }));
    expect(await screen.findByRole('heading', { name: '오늘의 문장' })).toBeInTheDocument();
    expect(screen.getByText(/세 번째로 돌아온 문장 · 3주 전 저장/)).toBeInTheDocument();
    expect(
      screen.getByText(/우리는 만날 때에 떠날 것을 염려하는 것과 같이 떠날 때에 다시 만날 것을 믿습니다\./),
    ).toBeInTheDocument();
    expect(screen.getByText('한용운, 『님의 침묵』 · 12쪽')).toBeInTheDocument();
    expect(screen.getByText('천천히 한 번 더 읽어 보세요.')).toBeInTheDocument();

    // C1 → C2
    await user.click(screen.getByRole('button', { name: '곱씹기' }));
    expect(await screen.findByRole('heading', { name: '곱씹기' })).toBeInTheDocument();
    expect(await screen.findByText("요즘 '다시 만날 것을 믿는' 사람이나 일이 있나요?")).toBeInTheDocument();
    const saveButton = screen.getByRole('button', { name: '남기기' });
    expect(saveButton).toBeDisabled();
    expect(screen.getByRole('button', { name: '건너뛰기' })).toBeEnabled();

    await user.type(
      screen.getByPlaceholderText('한 줄이면 충분해요'),
      '오늘은 다시 만날 약속을 하나 잡았다.',
    );
    expect(saveButton).toBeEnabled();

    // C2 → C3
    await user.click(saveButton);
    expect(
      await screen.findByRole('heading', { name: /3주 전의 나는\s*이렇게 읽었어요/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/처음 저장한 날/)).toBeInTheDocument();
    expect(screen.getByText(/하루 뒤/)).toBeInTheDocument();
    expect(screen.getByText(/사흘 뒤/)).toBeInTheDocument();
    expect(screen.getByText('이별 이야기인 줄 알았는데 이상하게 희망적이다.')).toBeInTheDocument();
    expect(screen.getByText('오늘')).toBeInTheDocument();
    expect(screen.getByText('오늘은 다시 만날 약속을 하나 잡았다.')).toBeInTheDocument();

    // C3 → C4
    await user.click(screen.getByRole('button', { name: '다음' }));
    expect(await screen.findByRole('heading', { name: '오늘의 곱씹기를 마쳤어요' })).toBeInTheDocument();
    expect(screen.getByText(/이 문장은/)).toHaveTextContent(/3주 뒤, \d{1,2}월 \d{1,2}일에 다시 돌아와요\./);
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();

    // C4 → D1: 오늘의 문장이 "오늘 곱씹은 문장"으로 바뀌어 있다
    await user.click(screen.getByRole('button', { name: '홈으로' }));
    expect(await screen.findByText('오늘 곱씹은 문장')).toBeInTheDocument();
    expect(screen.getByText(/오늘은 끝났어요/)).toBeInTheDocument();
  });

  it('건너뛰기로도 C3 에 오늘 항목이 붙고 C4 까지 간다', async () => {
    const user = userEvent.setup();
    renderApp('/today');

    await user.click(await screen.findByRole('button', { name: '곱씹기' }));
    await user.click(await screen.findByRole('button', { name: '건너뛰기' }));

    expect(await screen.findByText('오늘은 생각을 건너뛰었어요.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다음' }));
    expect(await screen.findByRole('heading', { name: '오늘의 곱씹기를 마쳤어요' })).toBeInTheDocument();
  });

  it('C1 뒤로 버튼은 홈으로 간다', async () => {
    const user = userEvent.setup();
    renderApp('/today');
    await user.click(await screen.findByRole('button', { name: '뒤로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
  });

  it('오늘 이미 마쳤으면 C1 은 홈으로 가는 버튼만 보여 준다', async () => {
    renderApp('/today', { todayKind: 'DONE' });
    expect(await screen.findByText('오늘의 곱씹기를 마친 문장')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '홈으로' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '곱씹기' })).not.toBeInTheDocument();
  });

  it('돌아온 문장이 없으면 C1 은 빈 상태와 홈 버튼을 보여 준다', async () => {
    renderApp('/today', { todayKind: 'NONE' });
    expect(await screen.findByText('오늘은 돌아온 문장이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '홈으로' })).toBeInTheDocument();
  });

  it('불러오기에 실패하면 C1 은 다시 시도와 홈 버튼을 보여 준다', async () => {
    renderApp('/today', { failAll: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 열어 주세요');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '홈으로' })).toBeInTheDocument();
  });

  it('시작 문장(STARTER)은 C2 에서 저장되지 않는다고 알리고 C4 로 간다', async () => {
    const user = userEvent.setup();
    renderApp('/today', { todayKind: 'STARTER' });

    expect(await screen.findByText('처음 만나는 문장')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '곱씹기' }));
    expect(await screen.findByText(/이 문장은 예시라 생각이 저장되지 않아요/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '건너뛰기' }));
    expect(await screen.findByRole('heading', { name: '오늘의 곱씹기를 마쳤어요' })).toBeInTheDocument();
    expect(screen.getByText(/내 문장을 저장하면 내일부터/)).toBeInTheDocument();
  });

  it('결과 없이 C3·C4 주소로 들어오면 홈으로 보낸다 (막다른 곳 없음)', async () => {
    renderApp('/today/done');
    await waitFor(() => expect(screen.getByText('문장일기')).toBeInTheDocument());
  });
});
