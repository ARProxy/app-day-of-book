import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeLatencyMs, fakeState, type FakeScenario } from '../fake/fakeApi';
import { AppRoutes } from './App';
import { Providers } from './Providers';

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

const SENTENCE = '박제가 되어 버린 천재를 아시오?';

describe('글귀 저장 흐름 D1 → B1 → B3m → B4 → B5 → D1 (시안 prototype.html)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
  });

  it('홈의 저장 버튼에서 직접 쓰고 최근 책을 붙여 저장하면 홈 목록 맨 앞에 보인다', async () => {
    const user = userEvent.setup();
    renderApp();

    // D1 → B1
    await user.click(await screen.findByRole('button', { name: '+ 문장 저장' }));
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();
    expect(screen.getByText('사진으로 찍기')).toBeInTheDocument();
    expect(screen.getByText('앨범에서 고르기')).toBeInTheDocument();
    expect(screen.getByText('카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요.')).toBeInTheDocument();

    // B1 → B3m
    await user.click(screen.getByText('직접 쓰기'));
    expect(await screen.findByRole('heading', { name: '문장을 적어 주세요' })).toBeInTheDocument();
    const next = screen.getByRole('button', { name: '다음' });
    expect(next).toBeDisabled();
    await user.type(screen.getByPlaceholderText('마음에 남은 문장'), SENTENCE);
    expect(next).toBeEnabled();

    // B3m → B4
    await user.click(next);
    expect(await screen.findByRole('heading', { name: '어느 책의 문장이에요?' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('책 제목이나 지은이로 찾기')).toBeInTheDocument();
    expect(screen.getByText('최근 책')).toBeInTheDocument();
    expect(await screen.findByText('님의 침묵')).toBeInTheDocument();
    expect(screen.getByText('하늘과 바람과 별과 시')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('쪽수 (선택)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '책 없이 저장할게요' })).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('쪽수 (선택)'), '12');

    // B4 → B5 (최근 책을 누르면 저장)
    await user.click(screen.getByText('님의 침묵'));
    expect(await screen.findByRole('heading', { name: /저장했어요\s*내일 다시 돌아와요/ })).toBeInTheDocument();
    expect(screen.getByText(SENTENCE)).toBeInTheDocument();
    expect(screen.getByText('한용운, 『님의 침묵』 · 12쪽')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/지금 드는 생각이 있다면/), '이상의 첫 문장. 오래 남는다.');

    // B5 → D1: 새 문장이 최근 저장한 문장 맨 앞에, 첫 생각이 세어진다
    await user.click(screen.getByRole('button', { name: '완료' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
    const row = (await screen.findByText(/박제가 되어 버린 천재를 아시오\?/)).closest('li');
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent('님의 침묵 · 생각 1개 · 내일 돌아와요');
    // 맨 앞 줄이다 (최근 저장한 문장 목록의 첫 li)
    expect(row!.parentElement!.firstElementChild).toBe(row);
  });

  it('책을 검색해서 고르거나, 결과가 없으면 직접 적어 저장할 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write');

    await user.type(await screen.findByPlaceholderText('마음에 남은 문장'), '날개야 다시 돋아라.');
    await user.click(screen.getByRole('button', { name: '다음' }));

    const search = await screen.findByPlaceholderText('책 제목이나 지은이로 찾기');
    await user.type(search, '이상');
    expect(await screen.findByText('검색 결과')).toBeInTheDocument();
    expect(await screen.findByText('날개')).toBeInTheDocument();
    expect(screen.queryByText('최근 책')).not.toBeInTheDocument();

    // 결과가 없는 검색어 → 직접 적기
    await user.clear(search);
    await user.type(search, '없는 책');
    expect(await screen.findByText('‘없는 책’로 찾은 책이 없어요.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '찾는 책이 없으면 직접 적기' }));
    const title = screen.getByPlaceholderText('책 제목');
    expect(title).toHaveValue('없는 책');
    await user.type(screen.getByPlaceholderText('지은이 (선택)'), '아무개');
    await user.click(screen.getByRole('button', { name: '이 책으로 저장' }));

    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();
    expect(screen.getByText('아무개, 『없는 책』')).toBeInTheDocument();
  });

  it('책 없이 저장하면 출처 없이 저장되고, 저장한 문장이 홈에 보인다', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write', { noRecentQuotes: true });

    const input = await screen.findByPlaceholderText('마음에 남은 문장');
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      errors.push(args.map(String).join(' ').slice(0, 400));
    });
    const warns: string[] = [];
    const spyWarn = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
      warns.push(args.map(String).join(' ').slice(0, 400));
    });
    await act(async () => {
      await user.type(input, '첫 문장.');
    });
    spy.mockRestore();
    spyWarn.mockRestore();
    expect(input).toHaveValue('첫 문장.');
    const label = screen.getByText('다음');
    throw new Error(
      `errors=${JSON.stringify(errors)} warns=${JSON.stringify(warns)} labelStyle=${label.getAttribute('style')} disabled=${label.closest('button')?.hasAttribute('disabled')}`,
    );
    await user.click(screen.getByRole('button', { name: '다음' }));
    expect(await screen.findByText(/아직 붙인 책이 없어요/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '책 없이 저장할게요' }));
    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();
    expect(screen.getByText('첫 문장.')).toBeInTheDocument();

    // 첫 생각 없이 완료 → 홈. 빈 상태였던 목록에 문장이 생긴다
    await user.click(screen.getByRole('button', { name: '완료' }));
    const row = (await screen.findByText(/첫 문장\./)).closest('li');
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent('생각 0개 · 내일 돌아와요');
    expect(row!.parentElement!.children).toHaveLength(1);
    expect(screen.queryByText(/아직 저장한 문장이 없어요/)).not.toBeInTheDocument();
  });

  it('사진·앨범은 준비 중 안내를 보여 주고 직접 쓰기로 이어진다', async () => {
    const user = userEvent.setup();
    renderApp('/capture');

    await user.click(await screen.findByText('사진으로 찍기'));
    expect(await screen.findByRole('heading', { name: '사진으로 넣기는 준비 중이에요' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '뒤로' }));

    await user.click(await screen.findByText('앨범에서 고르기'));
    expect(
      await screen.findByRole('heading', { name: '스크린샷으로 넣기는 준비 중이에요' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '직접 쓸게요' }));
    expect(await screen.findByRole('heading', { name: '문장을 적어 주세요' })).toBeInTheDocument();
  });

  it('B4 뒤로 ‹ 는 적던 문장을 유지한 B3m 으로, B3m 뒤로 ‹ 는 B1, B1 뒤로 ‹ 는 홈으로 간다', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write');

    await user.type(await screen.findByPlaceholderText('마음에 남은 문장'), '지켜질 문장');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await screen.findByRole('heading', { name: '어느 책의 문장이에요?' });

    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByPlaceholderText('마음에 남은 문장')).toHaveValue('지켜질 문장');

    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
  });

  it('저장에 실패하면 B4 에 남아 다시 시도할 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write', { failAll: true });

    await user.type(await screen.findByPlaceholderText('마음에 남은 문장'), '실패할 문장');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await screen.findByRole('heading', { name: '어느 책의 문장이에요?' });

    // 최근 책 불러오기 실패도 막다른 곳이 아니다
    expect(await screen.findByText(/최근 책을 불러오지 못했어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '책 없이 저장할게요' }));
    expect(await screen.findByRole('alert', { name: '' })).toHaveTextContent('저장하지 못했어요');
    expect(screen.getByRole('heading', { name: '어느 책의 문장이에요?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '뒤로' })).toBeInTheDocument();
  });

  it('적은 문장 없이 B4·B5 주소로 들어오면 B1·홈으로 보낸다 (막다른 곳 없음)', async () => {
    renderApp('/capture/book');
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();
  });

  it('저장 결과 없이 B5 주소로 들어오면 홈으로 보낸다', async () => {
    renderApp('/capture/done');
    await waitFor(() => expect(screen.getByText('문장일기')).toBeInTheDocument());
  });
});
