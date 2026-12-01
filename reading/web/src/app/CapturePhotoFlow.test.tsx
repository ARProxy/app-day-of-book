import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeLatencyMs, fakeState, type FakeScenario } from '../fake/fakeApi';
import { fakeImagePick } from '../fake/fakeImage';
import { LegacyAppRoutes as AppRoutes } from './legacyRoutes';
import { Providers } from './Providers';

// 옛 화면(v0.2 B2~B5 → D1) 단위 테스트. B5 뒤 옛 홈 목록을 확인하므로 legacyRoutes.tsx 로 돌린다 (2026-12-01 홈이 home-v3 피드로 바뀜)

function renderApp(initialPath = '/capture', scenario: Partial<FakeScenario> = {}) {
  fakeState.reset(scenario);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <Providers queryClient={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </Providers>,
  );
}

/** 가짜 글자 추출 결과(서버 FakeOcrClient 와 같은 네 줄). 둘째 줄이 형광펜 구간 */
const LINE_1 = '내를 건너서 숲으로';
const LINE_2 = '고개를 넘어서 마을로';
const LINE_3 = '어제도 가고 오늘도 갈';
const LINE_4 = '나의 길 새로운 길';

function pressed(name: string) {
  return screen.getByRole('button', { name, pressed: true });
}

function notPressed(name: string) {
  return screen.getByRole('button', { name, pressed: false });
}

describe('사진 입력 흐름 B1 → B2(글자 추출) → B3(문장 고르기) → B4 → B5 (시안 prototype.html, D-I32)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
    fakeImagePick.outcome = 'ok';
  });

  it('사진으로 찍기 → 글자를 읽고 → 표시된 줄이 골라진 B3 → 조각을 바꿔 고르고 → 책을 붙여 저장한다', async () => {
    const user = userEvent.setup();
    renderApp();

    // B1 → B2
    await user.click(await screen.findByText('사진으로 찍기'));

    // B3: 표시된 둘째 줄만 골라져 있다
    expect(await screen.findByRole('heading', { name: /남길 문장을\s*눌러 주세요/ })).toBeInTheDocument();
    expect(screen.getByText(/밑줄이나 형광펜 부분을 먼저 골라 두었어요/)).toBeInTheDocument();
    expect(pressed(LINE_2)).toBeInTheDocument();
    expect(notPressed(LINE_1)).toBeInTheDocument();
    expect(notPressed(LINE_3)).toBeInTheDocument();
    expect(notPressed(LINE_4)).toBeInTheDocument();

    // 셋째 줄을 더 고르고, 둘째 줄을 뺀다
    await user.click(notPressed(LINE_3));
    expect(pressed(LINE_3)).toBeInTheDocument();
    await user.click(pressed(LINE_2));
    expect(notPressed(LINE_2)).toBeInTheDocument();

    // B3 → B4
    const next = screen.getByRole('button', { name: '다음' });
    await waitFor(() => expect(next).toBeEnabled());
    await user.click(next);
    expect(await screen.findByRole('heading', { name: '어느 책의 문장이에요?' })).toBeInTheDocument();

    // B4 뒤로 ‹ 는 고른 조각을 유지한 B3 로
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: /남길 문장을/ })).toBeInTheDocument();
    expect(pressed(LINE_3)).toBeInTheDocument();
    expect(notPressed(LINE_2)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다음' }));

    // B4 → B5: 최근 책을 누르면 저장. 고른 조각이 문장으로, 입력 방법은 PHOTO
    await user.click(await screen.findByText('님의 침묵'));
    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(LINE_3))).toBeInTheDocument();
    expect(screen.getByText('한용운, 『님의 침묵』')).toBeInTheDocument();

    // B5 → 홈: 맨 앞 줄에 보인다 (홈 줄은 글귀를 다른 글자와 함께 그린다 → 정규식으로 찾는다)
    await user.click(screen.getByRole('button', { name: '완료' }));
    const row = (await screen.findByText(new RegExp(LINE_3))).closest('li');
    expect(row).not.toBeNull();
    expect(row!.parentElement!.firstElementChild).toBe(row);
  });

  it('앨범에서 고르기(스크린샷)도 같은 흐름으로 저장되고, 두 조각을 고르면 읽는 순서로 이어진다', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByText('앨범에서 고르기'));
    expect(await screen.findByRole('heading', { name: /남길 문장을/ })).toBeInTheDocument();

    await user.click(notPressed(LINE_1));
    await user.click(screen.getByRole('button', { name: '다음' }));
    await user.click(await screen.findByRole('button', { name: '책 없이 저장할게요' }));

    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${LINE_1} ${LINE_2}`))).toBeInTheDocument();
  });

  it('표시된 부분이 없으면 아무것도 골라져 있지 않고, 하나를 고르면 다음이 켜진다', async () => {
    const user = userEvent.setup();
    renderApp('/capture', { capture: 'unmarked' });

    await user.click(await screen.findByText('사진으로 찍기'));
    expect(await screen.findByRole('heading', { name: /남길 문장을/ })).toBeInTheDocument();
    expect(screen.getByText(/표시된 부분을 찾지 못해 직접 골라 주세요/)).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();

    await user.click(notPressed(LINE_4));
    await waitFor(() => expect(screen.getByRole('button', { name: '다음' })).toBeEnabled());
  });

  it('글자를 하나도 못 읽으면 빈 상태를 보이고 다시 찍기(B1)·직접 쓰기(B3m)로 이어진다', async () => {
    const user = userEvent.setup();
    renderApp('/capture', { capture: 'empty' });

    await user.click(await screen.findByText('사진으로 찍기'));
    expect(await screen.findByRole('heading', { name: '글자를 읽지 못했어요' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 찍기' }));
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();

    await user.click(screen.getByText('사진으로 찍기'));
    await user.click(await screen.findByRole('button', { name: '직접 쓸게요' }));
    expect(await screen.findByRole('heading', { name: '문장을 적어 주세요' })).toBeInTheDocument();
  });

  it('서버가 글자 추출에 실패하면 B2 에 이유를 보이고 다시 시도하거나 직접 쓸 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/capture', { capture: 'UPSTREAM_ERROR' });

    await user.click(await screen.findByText('사진으로 찍기'));
    expect(await screen.findByRole('heading', { name: '글자를 읽지 못했어요' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('잠시 뒤 다시 시도하거나 직접 쓸 수 있어요.');

    // 서버가 살아나면 다시 시도로 B3 에 간다
    fakeState.reset({ capture: 'marked' });
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('heading', { name: /남길 문장을/ })).toBeInTheDocument();
  });

  it('하루 한도를 넘으면 다시 시도 없이 직접 쓰기만 보인다', async () => {
    const user = userEvent.setup();
    renderApp('/capture', { capture: 'CAPTURE_LIMIT_EXCEEDED' });

    await user.click(await screen.findByText('앨범에서 고르기'));
    expect(await screen.findByRole('heading', { name: '글자를 읽지 못했어요' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('오늘 읽을 수 있는 사진을 모두 썼어요');
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '직접 쓸게요' }));
    expect(await screen.findByRole('heading', { name: '문장을 적어 주세요' })).toBeInTheDocument();
  });

  it('카메라 권한을 거부하면 이유를 보이고, 뒤로 ‹ 는 B1 로 간다', async () => {
    const user = userEvent.setup();
    fakeImagePick.outcome = 'denied';
    renderApp();

    await user.click(await screen.findByText('사진으로 찍기'));
    expect(await screen.findByRole('heading', { name: '사진을 받지 못했어요' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('카메라 권한이 없어요');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();
  });

  it('앨범에서 고르지 않고 닫으면 B1 로 돌아간다', async () => {
    const user = userEvent.setup();
    fakeImagePick.outcome = 'cancelled';
    renderApp();

    await user.click(await screen.findByText('앨범에서 고르기'));
    // B2 를 거쳐 B1 로 돌아온다 — 제목이 다시 보일 때까지 기다린다
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('heading', { name: /받지 못했어요/ })).not.toBeInTheDocument();
  });

  it('토스 앱 밖이라 앨범을 열 수 없으면 다시 시도 없이 직접 쓰기만 보인다', async () => {
    const user = userEvent.setup();
    fakeImagePick.outcome = 'unavailable';
    renderApp();

    await user.click(await screen.findByText('앨범에서 고르기'));
    expect(await screen.findByRole('heading', { name: '스크린샷을 받지 못했어요' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '직접 쓸게요' })).toBeInTheDocument();
  });

  it('읽은 글 없이 B2·B3 주소로 들어오면 B1 로 보낸다 (막다른 곳 없음)', async () => {
    renderApp('/capture/select');
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();
  });

  it('어느 방법인지 없이 B2 주소로 들어오면 B1 로 보낸다', async () => {
    renderApp('/capture/photo');
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();
  });
});
