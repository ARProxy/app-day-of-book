import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, fakeLatencyMs, fakeState, type FakeScenario } from '../fake/fakeApi';
import { fakeImagePick } from '../fake/fakeImage';
import { LegacyAppRoutes as AppRoutes } from './legacyRoutes';
import { Providers } from './Providers';

// 옛 화면(v0.2 B1~B5 → D1) 단위 테스트. B5 "완료" 뒤 옛 홈의 "최근 저장한 문장"을 확인하므로 legacyRoutes.tsx 로 돌린다
// (2026-12-01 홈이 home-v3 피드로 바뀜. B1~B5 자체는 새 라우트에도 주소로 남아 있다)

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

/**
 * B3m 에 들어가 문장을 적고 "다음"이 켜질 때까지 기다린다.
 * TDS Button 은 마운트 직후 잠깐 글자를 숨긴 채(display:none) 그려서 이름으로 바로 찾으면 못 찾을 수 있다
 * → 버튼이 이름으로 잡힐 때까지(화면이 자리 잡을 때까지) 기다린 뒤에 입력한다 (11-25 16:00 사이클의 간헐 실패 원인).
 */
async function writeSentence(user: ReturnType<typeof userEvent.setup>, sentence: string) {
  const next = await screen.findByRole('button', { name: '다음' });
  const input = screen.getByPlaceholderText('마음에 남은 문장');
  await user.type(input, sentence);
  expect(input).toHaveValue(sentence);
  await waitFor(() => expect(next).toBeEnabled());
  return next;
}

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
    expect(
      screen.getByText(
        '카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요. 사진은 글자를 읽는 데만 쓰고 저장하지 않아요.',
      ),
    ).toBeInTheDocument();

    // B1 → B3m
    await user.click(screen.getByText('직접 쓰기'));
    expect(await screen.findByRole('heading', { name: '문장을 적어 주세요' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '다음' })).toBeDisabled();
    const next = await writeSentence(user, SENTENCE);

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
    expect(
      await screen.findByRole('heading', { name: /저장했어요\s*내일 다시 돌아와요/ }),
    ).toBeInTheDocument();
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

  it('B3m 에 2,001자를 붙여넣으면 잘리지 않고, 안내가 보이고 "다음"이 비활성이다. 줄이면 다시 켜진다 (D-I36, design/b4-check.md 1.2)', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write');

    const next = await screen.findByRole('button', { name: '다음' });
    const input = screen.getByPlaceholderText('마음에 남은 문장');
    const tooLong = '가'.repeat(2001);
    await user.click(input);
    await user.paste(tooLong);

    // 잘라내지 않는다
    expect(input).toHaveValue(tooLong);
    expect((input as HTMLTextAreaElement).value.length).toBe(2001);
    expect(input).not.toHaveAttribute('maxlength');
    // 안내 + 다음 비활성
    expect(screen.getByRole('status')).toHaveTextContent(
      '한 번에 2,000자까지 저장할 수 있어요. 지금 2,001자예요.',
    );
    expect(next).toBeDisabled();

    // 한 글자만 지우면 2,000자 — 안내가 사라지고 다음이 켜진다
    await user.type(input, '{Backspace}');
    expect((input as HTMLTextAreaElement).value.length).toBe(2000);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await waitFor(() => expect(next).toBeEnabled());
  });

  it('책을 검색해서 고르거나, 결과가 없으면 직접 적어 저장할 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write');

    await user.click(await writeSentence(user, '날개야 다시 돋아라.'));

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

    await user.click(await writeSentence(user, '첫 문장.'));
    // 최근 책이 없을 때의 빈 상태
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

  it('B1 작은 글은 권한 안내와 "사진은 글자를 읽는 데만 쓰고 저장하지 않아요."를 한 단락으로 보인다 (시안 B1, D-E9)', async () => {
    renderApp('/capture');
    await screen.findByRole('heading', { name: '어떻게 넣을까요?' });
    const note = screen.getByText(/사진은 글자를 읽는 데만 쓰고 저장하지 않아요\./);
    expect(note.tagName).toBe('P');
    expect(note).toHaveTextContent(
      '카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요. 사진은 글자를 읽는 데만 쓰고 저장하지 않아요.',
    );
    // 옛 설계 문구는 화면에 없다
    expect(screen.queryByText(/책 페이지를 찍어 글자를 읽어요/)).not.toBeInTheDocument();
  });

  it('B4 뒤로 ‹ 는 적던 문장을 유지한 B3m 으로, B3m 뒤로 ‹ 는 B1, B1 뒤로 ‹ 는 홈으로 간다', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write');

    await user.click(await writeSentence(user, '지켜질 문장'));
    await screen.findByRole('heading', { name: '어느 책의 문장이에요?' });

    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByPlaceholderText('마음에 남은 문장')).toHaveValue('지켜질 문장');
    // 돌아온 B3m 에서도 "다음"이 바로 켜져 있다 (적던 문장이 비어 있지 않으므로)
    await waitFor(() => expect(screen.getByRole('button', { name: '다음' })).toBeEnabled());

    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
  });

  it('저장에 실패하면 B4 에 남아 다시 시도할 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/capture/write', { failAll: true });

    await user.click(await writeSentence(user, '실패할 문장'));
    await screen.findByRole('heading', { name: '어느 책의 문장이에요?' });

    // 최근 책 불러오기 실패도 막다른 곳이 아니다
    expect(await screen.findByText(/최근 책을 불러오지 못했어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '책 없이 저장할게요' }));
    // 최근 책 오류(alert)와 저장 오류(alert)가 함께 있으므로 문구로 찾는다
    const saveError = await screen.findByText('저장하지 못했어요. 잠시 후 다시 눌러 주세요.');
    expect(saveError).toHaveAttribute('role', 'alert');
    // D-I38: 오류 색(시안 --warn #d6336c). 회색 안내(#8b95a1)와 구분된다
    expect(saveError).toHaveStyle({ color: 'rgb(214, 51, 108)' });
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

/** 가짜 글자 추출 결과(fakeApi.createCapture)의 둘째 줄 — 형광펜 구간이라 B3 에서 처음부터 골라져 있다 */
const MARKED_LINE = '고개를 넘어서 마을로';

describe('B3 "글자 고치기" → B3m 에 고른 글을 채워 열고, 저장해도 inputType 은 사진 쪽을 유지한다 (design/decisions.md D-E8, D-I33)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
    fakeImagePick.outcome = 'ok';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('사진으로 찍기 → B3 글자 고치기 → B3m 에 고른 글이 들어 있고 → 고쳐서 저장하면 inputType 이 PHOTO 다', async () => {
    const createQuote = vi.spyOn(fakeApi, 'createQuote');
    const user = userEvent.setup();
    renderApp('/capture');

    // B1 → B2 → B3 (표시된 둘째 줄이 골라져 있다)
    await user.click(await screen.findByText('사진으로 찍기'));
    await screen.findByRole('heading', { name: /남길 문장을/ });
    expect(screen.getByRole('button', { name: MARKED_LINE, pressed: true })).toBeInTheDocument();

    // B3 아래: 주 버튼 "다음" + 약한 버튼 "글자 고치기"
    const fix = await screen.findByRole('button', { name: '글자 고치기' });
    await waitFor(() => expect(screen.getByRole('button', { name: '다음' })).toBeEnabled());
    await user.click(fix);

    // B3m: 고른 글이 채워져 있고 "다음"이 바로 켜져 있다
    expect(await screen.findByRole('heading', { name: '문장을 적어 주세요' })).toBeInTheDocument();
    const input = screen.getByPlaceholderText('마음에 남은 문장');
    expect(input).toHaveValue(MARKED_LINE);
    const next = await screen.findByRole('button', { name: '다음' });
    await waitFor(() => expect(next).toBeEnabled());

    // 오타를 고친다 (끝에 한 단어 덧붙임)
    await user.type(input, ' 간다');
    expect(input).toHaveValue(`${MARKED_LINE} 간다`);
    await user.click(next);

    // B4 → 저장. 요청의 inputType 은 MANUAL 이 아니라 PHOTO
    await user.click(await screen.findByRole('button', { name: '책 없이 저장할게요' }));
    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();
    expect(screen.getByText(`${MARKED_LINE} 간다`)).toBeInTheDocument();
    expect(createQuote).toHaveBeenCalledTimes(1);
    expect(createQuote.mock.calls[0]?.[0]).toMatchObject({ text: `${MARKED_LINE} 간다`, inputType: 'PHOTO' });
  });

  it('앨범에서 고르기 → 글자 고치기 → B4 뒤로 ‹ 로 B3m 에 돌아와도 글과 SCREENSHOT 이 유지되고, B3m 뒤로 ‹ 는 B1 이다', async () => {
    const createQuote = vi.spyOn(fakeApi, 'createQuote');
    const user = userEvent.setup();
    renderApp('/capture');

    await user.click(await screen.findByText('앨범에서 고르기'));
    await screen.findByRole('heading', { name: /남길 문장을/ });
    await user.click(await screen.findByRole('button', { name: '글자 고치기' }));

    const input = await screen.findByPlaceholderText('마음에 남은 문장');
    expect(input).toHaveValue(MARKED_LINE);
    await user.clear(input);
    await user.type(input, '고개를 넘어서 마을로.');
    const next = screen.getByRole('button', { name: '다음' });
    await waitFor(() => expect(next).toBeEnabled());
    await user.click(next);
    await screen.findByRole('heading', { name: '어느 책의 문장이에요?' });

    // B4 뒤로 ‹ → B3m (B3 가 아니라). 고친 글이 그대로
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByPlaceholderText('마음에 남은 문장')).toHaveValue('고개를 넘어서 마을로.');
    await waitFor(() => expect(screen.getByRole('button', { name: '다음' })).toBeEnabled());

    // 다시 B4 로 가서 저장 → 여전히 SCREENSHOT
    await user.click(screen.getByRole('button', { name: '다음' }));
    await user.click(await screen.findByRole('button', { name: '책 없이 저장할게요' }));
    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();
    expect(createQuote.mock.calls[0]?.[0]).toMatchObject({
      text: '고개를 넘어서 마을로.',
      inputType: 'SCREENSHOT',
    });

    // 다른 사진으로 다시: B3 → 글자 고치기 → B3m 뒤로 ‹ 는 B1 (시안 B3m 의 뒤로)
    await user.click(screen.getByRole('button', { name: '완료' }));
    await user.click(await screen.findByRole('button', { name: '+ 문장 저장' }));
    await user.click(await screen.findByText('앨범에서 고르기'));
    await user.click(await screen.findByRole('button', { name: '글자 고치기' }));
    await screen.findByRole('heading', { name: '문장을 적어 주세요' });
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '어떻게 넣을까요?' })).toBeInTheDocument();
  });

  it('B1 "직접 쓰기"로 들어온 B3m 은 그대로 MANUAL 로 저장한다 (글자 고치기와 섞이지 않음)', async () => {
    const createQuote = vi.spyOn(fakeApi, 'createQuote');
    const user = userEvent.setup();
    renderApp('/capture');

    await user.click(await screen.findByText('직접 쓰기'));
    await user.click(await writeSentence(user, '손으로 적은 문장.'));
    await user.click(await screen.findByRole('button', { name: '책 없이 저장할게요' }));
    expect(await screen.findByRole('heading', { name: /저장했어요/ })).toBeInTheDocument();
    expect(createQuote.mock.calls[0]?.[0]).toMatchObject({ text: '손으로 적은 문장.', inputType: 'MANUAL' });
  });

  it('고른 조각이 없어도 글자 고치기는 눌리고 빈 B3m 이 열린다 (막다른 곳 없음)', async () => {
    const user = userEvent.setup();
    renderApp('/capture', { capture: 'unmarked' });

    await user.click(await screen.findByText('사진으로 찍기'));
    await screen.findByRole('heading', { name: /남길 문장을/ });
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
    const fix = screen.getByRole('button', { name: '글자 고치기' });
    await waitFor(() => expect(fix).toBeEnabled());
    await user.click(fix);
    expect(await screen.findByPlaceholderText('마음에 남은 문장')).toHaveValue('');
  });
});
