import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { Providers } from '../app/Providers';
import { fakeLatencyMs } from '../fake/fakeApi';
import { HomeScreen } from './HomeScreen';

// 테스트 환경에는 VITE_API_BASE_URL 이 없으므로 src/api/client.ts 가 가짜 데이터를 고른다.

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Providers queryClient={client}>
      <MemoryRouter initialEntries={['/']}>
        <HomeScreen />
      </MemoryRouter>
    </Providers>,
  );
}

describe('D1 홈', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
  });

  it('오늘 돌아온 문장과 최근 문장, 저장 버튼을 보여 준다', async () => {
    renderHome();

    expect(await screen.findByText('오늘 돌아온 문장')).toBeInTheDocument();
    expect(screen.getByText(/우리는 만날 때에 떠날 것을 염려하는 것과 같이/)).toBeInTheDocument();
    expect(screen.getByText(/한용운, 『님의 침묵』/)).toBeInTheDocument();

    expect(screen.getByText('최근 저장한 문장')).toBeInTheDocument();
    expect(screen.getByText(/별 하나에 추억과/)).toBeInTheDocument();
    expect(screen.getByText(/하늘과 바람과 별과 시 · 생각 1개 · 내일 돌아와요/)).toBeInTheDocument();

    expect(screen.getByRole('button', { name: '+ 문장 저장' })).toBeInTheDocument();
  });

  it('알림을 거절한 사용자에게 찜하기 안내를 보여 준다', async () => {
    renderHome();
    await screen.findByText('오늘 돌아온 문장');
    expect(screen.getByTestId('bookmark-hint')).toHaveTextContent('찜하기');
  });
});
