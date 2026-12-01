import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../app/Providers';
import { fakeFeedState } from '../fake/fakeFeed';
import { SAVE_LABEL, SAVED_LABEL } from '../components/feed/FeedCardView';
import { FRIEND_SHEET_MESSAGE } from '../components/feed/FriendSheet';
import { FeedHomeScreen, FIRST_HINT, LAST_HINT } from './FeedHomeScreen';

// 테스트 환경에는 VITE_API_BASE_URL 이 없으므로 가짜 모드다 (src/api/config.ts).

function renderHome(path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Providers queryClient={client}>
      <MemoryRouter initialEntries={[path]}>
        <FeedHomeScreen />
      </MemoryRouter>
    </Providers>,
  );
}

/** 피드 안 카드의 제목(책 이름)을 순서대로 */
function cardTitles(): string[] {
  const feed = screen.getByTestId('feed');
  return within(feed)
    .getAllByRole('article')
    .map((a) => a.getAttribute('data-testid') ?? '');
}

const ALL_ORDER = [
  'feed-card-clean-code',
  'feed-card-demian',
  'feed-card-kundera',
  'feed-card-walden',
  'feed-card-mythical',
  'feed-card-woolf',
];

describe('글귀 홈 (시안 home-v3.html ① 홈)', () => {
  beforeEach(() => {
    fakeFeedState.reset();
    fakeFeedState.latencyMs = 0;
    // jsdom 에는 scrollIntoView·scrollTo 가 없다
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.scrollTo = vi.fn();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('기본 "모두": 시안 6장이 같은 순서·같은 배경으로, 문구는 시안 글자 그대로', async () => {
    renderHome();
    await screen.findByText('나중은 결코 오지 않는다.');

    expect(cardTitles()).toEqual(ALL_ORDER);
    const tones = within(screen.getByTestId('feed'))
      .getAllByRole('article')
      .map((a) => a.getAttribute('data-tone'));
    expect(tones).toEqual(['paper', 'night', 'paper', 'forest', 'ink', 'night']);

    // 1. 내 글귀 — 클린 코드
    const first = screen.getByTestId('feed-card-clean-code');
    expect(first).toHaveTextContent('내 글귀 · 어젯밤 · 스크린샷');
    expect(first).toHaveTextContent(
      '르블랑의 법칙. 오늘도 "나중에 고치자"를 세 번 말했다. 그중 하나는 지금 고치자.',
    );
    expect(first).toHaveTextContent('클린 코드');
    expect(first).toHaveTextContent('로버트 C. 마틴 · 2장');
    expect(first).toHaveTextContent(FIRST_HINT);

    // 2. 지수 — 데미안
    const demian = screen.getByTestId('feed-card-demian');
    expect(demian).toHaveTextContent('지수의 글귀 · 어제 밤 11:40');
    expect(demian).toHaveTextContent(
      '새는 알에서 나오려고 투쟁한다. 알은 세계다. 태어나려는 자는 하나의 세계를 깨뜨려야 한다.',
    );
    expect(demian).toHaveTextContent('헤르만 헤세 · 전영애 옮김');

    // 3. 민호 — 담은 상태
    const kundera = screen.getByTestId('feed-card-kundera');
    expect(kundera).toHaveTextContent('민호의 글귀 · 이틀 전');
    expect(kundera).toHaveTextContent('밀란 쿤데라 · 이재룡 옮김');
    expect(within(kundera).getByRole('button', { name: SAVED_LABEL })).toBeInTheDocument();

    // 4. 모두 — 월든
    const walden = screen.getByTestId('feed-card-walden');
    expect(walden).toHaveTextContent('숲속의책벌레 · 모두에게 · 3시간 전');
    expect(walden).toHaveTextContent('헨리 데이비드 소로');

    // 5. 내 글귀 — 맨먼스 미신
    const mythical = screen.getByTestId('feed-card-mythical');
    expect(mythical).toHaveTextContent('내 글귀 · 지난주 · 사진');
    expect(mythical).toHaveTextContent('프레더릭 브룩스 · 2장');

    // 6. 시작 묶음 — 자기만의 방 (마지막: ↓ 없음, 끝 안내)
    const woolf = screen.getByTestId('feed-card-woolf');
    expect(woolf).toHaveTextContent('시작 묶음 · 모두에게');
    expect(woolf).toHaveTextContent('1929년 문장. 방은 생겼는데 방에서 하는 일이 문제다.');
    expect(woolf).toHaveTextContent(LAST_HINT);
    expect(within(woolf).queryByRole('button', { name: '다음 글귀' })).not.toBeInTheDocument();

    // 힌트는 첫 카드에만
    expect(screen.getAllByText(FIRST_HINT)).toHaveLength(1);
    // 칩 기본값은 "모두"
    expect(screen.getByRole('tab', { name: '모두' })).toHaveAttribute('aria-selected', 'true');
  });

  it('① 칩 전환: 나 = 내 글귀 2장, 친구 = 지수·민호, 모두 = 전체', async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByText('나중은 결코 오지 않는다.');

    await user.click(screen.getByRole('tab', { name: '나' }));
    expect(cardTitles()).toEqual(['feed-card-clean-code', 'feed-card-mythical']);
    expect(screen.getByRole('tab', { name: '나' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('tab', { name: '친구' }));
    expect(cardTitles()).toEqual(['feed-card-demian', 'feed-card-kundera']);
    expect(screen.queryByTestId('feed-card-invite')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: '모두' }));
    expect(cardTitles()).toEqual(ALL_ORDER);
  });

  it('② 친구 0명: "친구" 칩은 초대 카드만, "모두"는 친구 카드 자리에 초대 카드, "나"에는 없다', async () => {
    const user = userEvent.setup();
    fakeFeedState.friendCount = 0;
    renderHome();
    await screen.findByText('나중은 결코 오지 않는다.');

    // 모두: 2번 자리(친구 카드 자리)에 초대 카드
    expect(cardTitles()).toEqual([
      'feed-card-clean-code',
      'feed-card-invite',
      'feed-card-walden',
      'feed-card-mythical',
      'feed-card-woolf',
    ]);

    await user.click(screen.getByRole('tab', { name: '친구' }));
    expect(cardTitles()).toEqual(['feed-card-invite']);
    const invite = screen.getByTestId('feed-card-invite');
    expect(invite).toHaveTextContent('친구의 글귀 자리');
    expect(invite).toHaveTextContent('친구가 어제 밑줄 친 문장이여기 올라와요.');
    expect(invite).toHaveTextContent('책 한 권만 같이 읽는 사람이 있으면 돼요. 코드 6자리로 연결해요.');
    expect(within(invite).getByRole('button', { name: '친구 연결하기' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: '나' }));
    expect(screen.queryByTestId('feed-card-invite')).not.toBeInTheDocument();
  });

  it('② 가짜 모드: ?friends=0 쿼리로도 친구 0명 상태를 켤 수 있다', async () => {
    renderHome('/?friends=0');
    await screen.findByText('나중은 결코 오지 않는다.');
    expect(screen.getByTestId('feed-card-invite')).toBeInTheDocument();
    expect(screen.queryByTestId('feed-card-demian')).not.toBeInTheDocument();
  });

  it('③ 담기: 남의 글귀에서 ＋ 담기 ↔ ✓ 담았어요 토글, 내 글귀에는 담기 버튼이 없다', async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByText('나중은 결코 오지 않는다.');

    const demian = screen.getByTestId('feed-card-demian');
    const save = within(demian).getByRole('button', { name: SAVE_LABEL });
    expect(save).toHaveAttribute('aria-pressed', 'false');
    await user.click(save);
    expect(within(demian).getByRole('button', { name: SAVED_LABEL })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(demian).getByRole('button', { name: SAVED_LABEL }));
    expect(within(demian).getByRole('button', { name: SAVE_LABEL })).toBeInTheDocument();

    // 이미 담은 민호 글귀는 반대로
    const kundera = screen.getByTestId('feed-card-kundera');
    await user.click(within(kundera).getByRole('button', { name: SAVED_LABEL }));
    expect(within(kundera).getByRole('button', { name: SAVE_LABEL })).toBeInTheDocument();

    for (const id of ['feed-card-clean-code', 'feed-card-mythical']) {
      const mine = screen.getByTestId(id);
      expect(within(mine).queryByRole('button', { name: SAVE_LABEL })).not.toBeInTheDocument();
      expect(within(mine).queryByRole('button', { name: SAVED_LABEL })).not.toBeInTheDocument();
    }
  });

  it('④ ↓ 를 누르면 다음 카드로 scrollIntoView 한다', async () => {
    const user = userEvent.setup();
    renderHome();
    await screen.findByText('나중은 결코 오지 않는다.');

    const first = screen.getByTestId('feed-card-clean-code');
    await user.click(within(first).getByRole('button', { name: '다음 글귀' }));

    const demian = screen.getByTestId('feed-card-demian');
    expect(demian.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    // 마지막 카드 앞까지 ↓ 가 있고 마지막에는 없다
    expect(screen.getAllByRole('button', { name: '다음 글귀' })).toHaveLength(5);
  });

  it('⊕ 와 "친구 연결하기"는 바텀시트 한 줄 "친구 연결은 곧 열려요"를 띄운다', async () => {
    const user = userEvent.setup();
    fakeFeedState.friendCount = 0;
    renderHome();
    await screen.findByText('나중은 결코 오지 않는다.');

    expect(screen.queryByText(FRIEND_SHEET_MESSAGE)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '친구 연결' }));
    expect(await screen.findByText(FRIEND_SHEET_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '알겠어요' }));
    await waitFor(() => expect(screen.queryByText(FRIEND_SHEET_MESSAGE)).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: '친구 연결하기' }));
    expect(await screen.findByText(FRIEND_SHEET_MESSAGE)).toBeInTheDocument();
  });

  it('불러오기에 실패하면 다시 시도 버튼을 보여 주고, 성공하면 피드가 뜬다', async () => {
    const user = userEvent.setup();
    fakeFeedState.fail = true;
    renderHome();
    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 열어 주세요');

    fakeFeedState.fail = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('나중은 결코 오지 않는다.')).toBeInTheDocument();
  });

  it('⑤ 개발 흔적(TODO·placeholder·영어 개발 문구)이 화면에 없다', async () => {
    renderHome();
    await screen.findByText('나중은 결코 오지 않는다.');
    const text = screen.getByRole('main').textContent ?? '';
    expect(text).not.toMatch(/TODO|FIXME|placeholder|lorem|undefined|null|NaN|\[object/i);
  });
});
