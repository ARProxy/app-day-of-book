// 글귀 홈 가짜 데이터 — 시안 home-v3.html 의 카드 6장을 글자 그대로, 같은 순서·같은 배경으로.
// 1 클린 코드(나·종이) → 2 데미안(지수·밤하늘) → 3 참을 수 없는 존재의 가벼움(민호·종이·담은 상태) →
// 4 월든(숲속의책벌레·숲) → 5 맨먼스 미신(나·잉크) → 6 자기만의 방(시작 묶음·밤하늘)
import type { FeedApi, FeedCard, FeedResponse } from '../api/feed';
import { ApiError } from '../api/errors';

export const fakeFeedCards: FeedCard[] = [
  {
    id: 'clean-code',
    owner: { kind: 'me', when: '어젯밤 · 스크린샷' },
    tone: 'paper',
    text: '나중은 결코 오지 않는다.',
    thought: '르블랑의 법칙. 오늘도 "나중에 고치자"를 세 번 말했다. ',
    thoughtBold: '그중 하나는 지금 고치자.',
    book: { title: '클린 코드', byline: '로버트 C. 마틴 · 2장', coverLabel: 'Clean Code', cover: 'clean' },
    saved: false,
  },
  {
    id: 'demian',
    owner: { kind: 'friend', name: '지수', initial: '지', avatar: 'fr1', when: '어제 밤 11:40' },
    tone: 'night',
    text: '새는 알에서 나오려고 투쟁한다. 알은 세계다. 태어나려는 자는 하나의 세계를 깨뜨려야 한다.',
    thought: '출근길마다 알껍질 깨는 기분. 깨고 나면 또 알이던데, 그래도 깨는 쪽이 낫다.',
    book: { title: '데미안', byline: '헤르만 헤세 · 전영애 옮김', coverLabel: '데미안', cover: 'demian' },
    saved: false,
  },
  {
    id: 'kundera',
    owner: { kind: 'friend', name: '민호', initial: '민', avatar: 'fr2', when: '이틀 전' },
    tone: 'paper',
    text: '한 번은 중요하지 않다. 한 번뿐인 것은 전혀 없었던 것과 같다.',
    thought: 'Einmal ist keinmal. 그래서 두 번째 읽는 중. 처음엔 토마시가 싫었는데.',
    book: {
      title: '참을 수 없는 존재의 가벼움',
      byline: '밀란 쿤데라 · 이재룡 옮김',
      coverLabel: '참을 수 없는 존재의 가벼움',
      cover: 'kundera',
    },
    saved: true,
  },
  {
    id: 'walden',
    owner: { kind: 'public', name: '숲속의책벌레', initial: '숲', when: '3시간 전' },
    tone: 'forest',
    text: '나는 의도적으로 살고 싶어서 숲으로 갔다. 삶의 본질적인 사실들만을 마주하고, 삶이 가르쳐 주는 것을 배울 수 있는지 알아보고 싶었다.',
    long: true,
    thought: '의도적으로 산다는 게 뭔지 아직 모르겠다. 적어도 출근길에 쇼츠는 안 봤다.',
    book: { title: '월든', byline: '헨리 데이비드 소로', coverLabel: '월든', cover: 'walden' },
    saved: false,
  },
  {
    id: 'mythical',
    owner: { kind: 'me', when: '지난주 · 사진' },
    tone: 'ink',
    text: '지연되는 소프트웨어 프로젝트에 인력을 추가하면 더 늦어진다.',
    thought: '이번 분기 계획 회의 들어가기 전에 다시 읽음. 말은 못 하고 글귀만 저장.',
    book: {
      title: '맨먼스 미신',
      byline: '프레더릭 브룩스 · 2장',
      coverLabel: 'The Mythical Man-Month',
      cover: 'mythical',
    },
    saved: false,
  },
  {
    id: 'woolf',
    owner: { kind: 'public', name: '시작 묶음', initial: '책', when: null },
    tone: 'night',
    text: '여성이 소설을 쓰려면 돈과 자기만의 방이 있어야 한다.',
    thought: '1929년 문장. 방은 생겼는데 방에서 하는 일이 문제다.',
    book: { title: '자기만의 방', byline: '버지니아 울프', coverLabel: '자기만의 방', cover: 'woolf' },
    saved: false,
  },
];

/** 테스트·시연이 바꾸는 가짜 상태. 홈은 `?friends=0` 쿼리로도 친구 0명을 켤 수 있다 (가짜 모드에서만) */
export const fakeFeedState = {
  /** 시안 오른쪽 메모 "친구 0명으로 보기". 기본은 친구 2명(지수·민호) */
  friendCount: 2,
  /** true 면 피드 요청이 실패한다 (오류 상태 확인용) */
  fail: false,
  /** 네트워크처럼 보이도록 짧게 기다린다. 테스트에서는 0 */
  latencyMs: 150,
  reset(): void {
    this.friendCount = 2;
    this.fail = false;
  },
};

export const fakeFeedApi: FeedApi = {
  async getFeed(): Promise<FeedResponse> {
    await new Promise((resolve) => setTimeout(resolve, fakeFeedState.latencyMs));
    if (fakeFeedState.fail) {
      throw new ApiError(503, { code: 'FAKE_UNAVAILABLE', message: '가짜 서버가 꺼져 있습니다.' });
    }
    return { cards: fakeFeedCards.map((c) => ({ ...c })), friendCount: fakeFeedState.friendCount };
  },
};
