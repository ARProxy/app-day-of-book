// 서버가 없을 때 쓰는 가짜 데이터. 모양은 src/api/types.ts 를 그대로 따른다.
// 서버의 FakeBookSearchClient(저작권 만료 한국 문학)와 같은 책을 쓴다 — 시안 D1의 예시와도 같다.
import type { ReadingApi } from '../api/client';
import type { BookSummary, HomeResponse, QuoteSummary, RecentQuote } from '../api/types';
import { addDays, toIsoDate } from '../lib/dates';

const books = {
  nim: { id: 1, title: '님의 침묵', author: '한용운' },
  sky: { id: 2, title: '하늘과 바람과 별과 시', author: '윤동주' },
  azalea: { id: 3, title: '진달래꽃', author: '김소월' },
} satisfies Record<string, BookSummary>;

function daysAgo(days: number, now: Date): string {
  return addDays(now, -days).toISOString();
}

export function buildFakeHome(now: Date = new Date()): HomeResponse {
  const today = toIsoDate(now);

  const todayQuote: QuoteSummary = {
    id: 101,
    text: '우리는 만날 때에 떠날 것을 염려하는 것과 같이 떠날 때에 다시 만날 것을 믿습니다.',
    page: 12,
    book: books.nim,
    inputType: 'CAMERA',
    reviewStage: 2,
    reviewCount: 2,
    nextReviewAt: today,
    lastReviewedAt: daysAgo(7, now),
    createdAt: daysAgo(21, now),
  };

  const recentQuotes: RecentQuote[] = [
    {
      id: 101,
      text: todayQuote.text,
      book: books.nim,
      reflectionCount: 3,
      nextReviewAt: toIsoDate(addDays(now, 19)),
      createdAt: todayQuote.createdAt,
    },
    {
      id: 102,
      text: '별 하나에 추억과 별 하나에 사랑과 별 하나에 쓸쓸함과',
      book: books.sky,
      reflectionCount: 1,
      nextReviewAt: toIsoDate(addDays(now, 1)),
      createdAt: daysAgo(2, now),
    },
    {
      id: 103,
      text: '나 보기가 역겨워 가실 때에는 말없이 고이 보내 드리우리다',
      book: books.azalea,
      reflectionCount: 2,
      nextReviewAt: toIsoDate(addDays(now, 3)),
      createdAt: daysAgo(4, now),
    },
  ];

  return {
    today: { date: today, kind: 'QUOTE', quote: todayQuote, starter: null },
    recentQuotes,
    // 알림을 거절한 사용자 → 홈에 찜하기 안내가 보인다 (시안 D1 메모)
    notification: { notifyTime: null, notifyAgreed: false },
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 네트워크처럼 보이도록 짧게 기다린다. 테스트에서는 0으로 바꾼다 */
export const fakeLatencyMs = { value: 150 };

export const fakeApi: ReadingApi = {
  async getHome() {
    await delay(fakeLatencyMs.value);
    return buildFakeHome();
  },
};
