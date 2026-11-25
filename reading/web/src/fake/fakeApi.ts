// 서버가 없을 때 쓰는 가짜 데이터. 모양은 src/api/types.ts 를 그대로 따른다.
// 서버의 FakeBookSearchClient(저작권 만료 한국 문학)와 같은 책을 쓴다 — 시안 D1·C1~C4의 예시와도 같다.
// 상태를 가진다: 곱씹기를 남기면 오늘의 문장이 DONE 으로 바뀌고 타임라인 끝에 붙는다 (시안처럼 끝까지 눌러 보기 위해).
import type { ReadingApi } from '../api/client';
import { ApiError } from '../api/errors';
import type {
  BookResponse,
  BookSummary,
  HomeResponse,
  PromptResponse,
  QuoteCreateResponse,
  QuoteDetailResponse,
  QuoteSummary,
  RecentBook,
  RecentQuote,
  ReflectionResponse,
  ReflectionResult,
  TodayKind,
  TodayResponse,
} from '../api/types';
import { addDays, toIsoDate } from '../lib/dates';

const books = {
  nim: { id: 1, title: '님의 침묵', author: '한용운' },
  sky: { id: 2, title: '하늘과 바람과 별과 시', author: '윤동주' },
  azalea: { id: 3, title: '진달래꽃', author: '김소월' },
} satisfies Record<string, BookSummary>;

/** 서버 FakeBookSearchClient.POOL 과 같은 8권. 앞 3권은 위 `books` 와 같은 id 다 */
const bookPool: BookResponse[] = [
  { id: 1, title: '님의 침묵', author: '한용운', publisher: '회동서관', coverUrl: null, source: 'FAKE' },
  { id: 2, title: '하늘과 바람과 별과 시', author: '윤동주', publisher: '정음사', coverUrl: null, source: 'FAKE' },
  { id: 3, title: '진달래꽃', author: '김소월', publisher: '매문사', coverUrl: null, source: 'FAKE' },
  { id: 4, title: '날개', author: '이상', publisher: '조광', coverUrl: null, source: 'FAKE' },
  { id: 5, title: '무정', author: '이광수', publisher: '신문관', coverUrl: null, source: 'FAKE' },
  { id: 6, title: '운수 좋은 날', author: '현진건', publisher: '개벽', coverUrl: null, source: 'FAKE' },
  { id: 7, title: '메밀꽃 필 무렵', author: '이효석', publisher: '조광', coverUrl: null, source: 'FAKE' },
  { id: 8, title: '사랑하는 까닭', author: '한용운', publisher: null, coverUrl: null, source: 'FAKE' },
];

/** 서버 설계 7.1절의 간격 중 오늘(세 번째 돌아옴) 뒤 다음 간격 = 21일 → 시안 C4 "3주 뒤" */
const NEXT_INTERVAL_DAYS = 21;

function daysAgo(days: number, now: Date): string {
  return addDays(now, -days).toISOString();
}

/** 테스트·시연에서 바꿀 수 있는 시나리오 */
export interface FakeScenario {
  /** 오늘의 문장 종류. 기본 QUOTE (시안과 같은 "세 번째로 돌아온 문장") */
  todayKind: TodayKind;
  /** 최근 저장한 문장이 없는 사용자 */
  noRecentQuotes: boolean;
  /** 알림 동의 상태 */
  notifyAgreed: boolean;
  /** true 면 모든 요청이 실패한다 (오류 상태 화면 확인용) */
  failAll: boolean;
}

/** B4→B5 에서 저장한 글귀 (새로운 것이 앞) */
interface SavedQuote {
  quote: QuoteSummary;
  reflections: ReflectionResponse[];
}

interface FakeStore {
  scenario: FakeScenario;
  /** 오늘 곱씹기를 마쳤는가 (남기기·건너뛰기 뒤 true) */
  reviewedToday: boolean;
  /** 오늘 남긴 생각. 건너뛰었으면 null */
  todayReflection: ReflectionResponse | null;
  /** 이번 실행에서 저장한 글귀. 홈 목록 맨 앞과 최근 책에 보인다 */
  savedQuotes: SavedQuote[];
  /** 직접 적어 만든 책 */
  manualBooks: BookSummary[];
  nextQuoteId: number;
  nextReflectionId: number;
  nextBookId: number;
}

const defaultScenario: FakeScenario = {
  todayKind: 'QUOTE',
  noRecentQuotes: false,
  notifyAgreed: false,
  failAll: false,
};

const FIRST_SAVED_QUOTE_ID = 201;
const FIRST_MANUAL_BOOK_ID = 101;

const store: FakeStore = {
  scenario: { ...defaultScenario },
  reviewedToday: false,
  todayReflection: null,
  savedQuotes: [],
  manualBooks: [],
  nextQuoteId: FIRST_SAVED_QUOTE_ID,
  nextReflectionId: 1001,
  nextBookId: FIRST_MANUAL_BOOK_ID,
};

/** 테스트와 시연이 가짜 상태를 바꾸는 유일한 입구 */
export const fakeState = {
  reset(overrides: Partial<FakeScenario> = {}): void {
    store.scenario = { ...defaultScenario, ...overrides };
    store.reviewedToday = false;
    store.todayReflection = null;
    store.savedQuotes = [];
    store.manualBooks = [];
    store.nextQuoteId = FIRST_SAVED_QUOTE_ID;
    store.nextReflectionId = 1001;
    store.nextBookId = FIRST_MANUAL_BOOK_ID;
  },
};

const TODAY_QUOTE_ID = 101;
/** 시안 C1 "세 번째로 돌아온 문장 · 3주 전 저장": 1·3·7일 뒤 세 번 돌아왔고(저장 때 첫 생각 포함 생각 3개), 오늘이 21일째 */
const SAVED_DAYS_AGO = 21;

function buildTodayQuote(now: Date): QuoteSummary {
  const done = store.reviewedToday;
  return {
    id: TODAY_QUOTE_ID,
    text: '우리는 만날 때에 떠날 것을 염려하는 것과 같이 떠날 때에 다시 만날 것을 믿습니다.',
    page: 12,
    book: books.nim,
    inputType: 'PHOTO',
    reviewStage: done ? 4 : 3,
    reviewCount: done ? 3 : 2,
    nextReviewAt: done ? toIsoDate(addDays(now, NEXT_INTERVAL_DAYS)) : toIsoDate(now),
    lastReviewedAt: done ? now.toISOString() : daysAgo(SAVED_DAYS_AGO - 7, now),
    createdAt: daysAgo(SAVED_DAYS_AGO, now),
  };
}

/** 시안 C3 타임라인: 처음 저장한 날 · 하루 뒤 · 사흘 뒤 (일주일 뒤는 건너뛴 것으로 둔다) */
function buildPastReflections(now: Date): ReflectionResponse[] {
  return [
    {
      id: 1,
      body: '이별 이야기인 줄 알았는데 이상하게 희망적이다.',
      reviewStageAtWrite: 0,
      createdAt: daysAgo(SAVED_DAYS_AGO, now),
    },
    {
      id: 2,
      body: '이직하면서 헤어진 팀 사람들이 생각났다.',
      reviewStageAtWrite: 0,
      createdAt: daysAgo(SAVED_DAYS_AGO - 1, now),
    },
    {
      id: 3,
      body: '떠날 때 이미 다시 만날 걸 믿는 마음. 그게 어른스러운 거 같다.',
      reviewStageAtWrite: 1,
      createdAt: daysAgo(SAVED_DAYS_AGO - 3, now),
    },
  ];
}

export function buildFakeToday(now: Date = new Date()): TodayResponse {
  const date = toIsoDate(now);
  const kind = store.scenario.todayKind;
  if (kind === 'NONE') return { date, kind: 'NONE', quote: null, starter: null };
  if (kind === 'STARTER') {
    return {
      date,
      kind: 'STARTER',
      quote: null,
      starter: {
        id: 1,
        text: '별 하나에 추억과 별 하나에 사랑과 별 하나에 쓸쓸함과 별 하나에 동경과',
        author: '윤동주',
        work: '별 헤는 밤',
        question: '요즘 별 하나에 붙이고 싶은 이름이 있나요?',
      },
    };
  }
  const quote = buildTodayQuote(now);
  const done = kind === 'DONE' || store.reviewedToday;
  return { date, kind: done ? 'DONE' : 'QUOTE', quote, starter: null };
}

/** 시안 D1 "최근 저장한 문장"에 미리 들어 있는 글귀 3개 (오늘의 문장 포함) */
function buildSeedRecentQuotes(now: Date): RecentQuote[] {
  const todayQuote = buildTodayQuote(now);
  return [
        {
          id: TODAY_QUOTE_ID,
          text: todayQuote.text,
          book: books.nim,
          reflectionCount: 3 + (store.todayReflection ? 1 : 0),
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
}

/** 서버 `GET /api/home` 과 같이 최근 5개. 이번 실행에서 저장한 글귀가 맨 앞에 온다 */
const HOME_RECENT_LIMIT = 5;

export function buildFakeHome(now: Date = new Date()): HomeResponse {
  const saved: RecentQuote[] = store.savedQuotes.map(({ quote, reflections }) => ({
    id: quote.id,
    text: quote.text,
    book: quote.book,
    reflectionCount: reflections.length,
    nextReviewAt: quote.nextReviewAt,
    createdAt: quote.createdAt,
  }));
  const seed = store.scenario.noRecentQuotes ? [] : buildSeedRecentQuotes(now);
  const recentQuotes = [...saved, ...seed].slice(0, HOME_RECENT_LIMIT);

  return {
    today: buildFakeToday(now),
    recentQuotes,
    // 기본은 알림을 거절한 사용자 → 홈에 찜하기 안내가 보인다 (시안 D1 메모)
    notification: store.scenario.notifyAgreed
      ? { notifyTime: '21:00', notifyAgreed: true }
      : { notifyTime: null, notifyAgreed: false },
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 네트워크처럼 보이도록 짧게 기다린다. 테스트에서는 0으로 바꾼다 */
export const fakeLatencyMs = { value: 150 };

async function simulate(): Promise<void> {
  await delay(fakeLatencyMs.value);
  if (store.scenario.failAll) {
    throw new ApiError(503, { code: 'FAKE_UNAVAILABLE', message: '가짜 서버가 꺼져 있습니다.' });
  }
}

export const fakeApi: ReadingApi = {
  async getHome() {
    await simulate();
    return buildFakeHome();
  },

  async getToday() {
    await simulate();
    return buildFakeToday();
  },

  async getPrompt(quoteId): Promise<PromptResponse> {
    await simulate();
    if (quoteId !== TODAY_QUOTE_ID) {
      throw new ApiError(404, { code: 'QUOTE_NOT_FOUND', message: '글귀를 찾을 수 없습니다.' });
    }
    return {
      quoteId,
      reviewStage: 3,
      question: "요즘 '다시 만날 것을 믿는' 사람이나 일이 있나요?",
      model: 'fake',
      createdAt: new Date().toISOString(),
    };
  },

  async postReflection(quoteId, request): Promise<ReflectionResult> {
    await simulate();
    const now = new Date();
    if (quoteId !== TODAY_QUOTE_ID) {
      throw new ApiError(404, { code: 'QUOTE_NOT_FOUND', message: '글귀를 찾을 수 없습니다.' });
    }
    if (store.reviewedToday || store.scenario.todayKind === 'DONE') {
      const next = buildTodayQuote(now).nextReviewAt;
      throw new ApiError(409, {
        code: 'QUOTE_NOT_DUE',
        message: `이 문장은 ${next}에 다시 돌아옵니다. 그때 생각을 남겨 주세요.`,
      });
    }
    const body = (request.body ?? '').trim();
    store.reviewedToday = true;
    store.todayReflection = body
      ? { id: 4, body, reviewStageAtWrite: 3, createdAt: now.toISOString() }
      : null;
    const quote = buildTodayQuote(now);
    return {
      skipped: !store.todayReflection,
      reflection: store.todayReflection,
      reviewStage: quote.reviewStage,
      reviewCount: quote.reviewCount,
      nextReviewAt: quote.nextReviewAt as string,
    };
  },

  async getQuote(quoteId): Promise<QuoteDetailResponse> {
    await simulate();
    const now = new Date();
    const saved = store.savedQuotes.find((s) => s.quote.id === quoteId);
    if (saved) return { quote: saved.quote, reflections: [...saved.reflections] };
    if (quoteId !== TODAY_QUOTE_ID) {
      throw new ApiError(404, { code: 'QUOTE_NOT_FOUND', message: '글귀를 찾을 수 없습니다.' });
    }
    const reflections = buildPastReflections(now);
    if (store.todayReflection) reflections.push(store.todayReflection);
    return { quote: buildTodayQuote(now), reflections };
  },

  async searchBooks(query) {
    await simulate();
    const needle = query.trim().toLowerCase();
    if (needle.length === 0 || needle.length > 100) {
      throw new ApiError(400, { code: 'BAD_REQUEST', message: '검색어를 입력해 주세요.' });
    }
    const books = bookPool.filter(
      (b) => b.title.toLowerCase().includes(needle) || (b.author ?? '').toLowerCase().includes(needle),
    );
    return { books };
  },

  async getRecentBooks() {
    await simulate();
    const now = new Date();
    // 내 글귀가 최근에 붙은 순. 이번 실행에서 저장한 글귀의 책 → 미리 들어 있는 글귀의 책
    const seed = store.scenario.noRecentQuotes ? [] : buildSeedRecentQuotes(now);
    const ordered = [
      ...store.savedQuotes.map((s) => ({ book: s.quote.book, at: s.quote.createdAt })),
      ...seed.map((q) => ({ book: q.book, at: q.createdAt })),
    ];
    const byId = new Map<number, RecentBook>();
    for (const { book, at } of ordered) {
      if (!book) continue;
      const existing = byId.get(book.id);
      if (existing) {
        existing.quoteCount += 1;
        continue;
      }
      const pooled = bookPool.find((b) => b.id === book.id);
      byId.set(book.id, {
        id: book.id,
        title: book.title,
        author: book.author,
        publisher: pooled?.publisher ?? null,
        coverUrl: pooled?.coverUrl ?? null,
        quoteCount: 1,
        lastQuoteAt: at,
      });
    }
    return { books: [...byId.values()].slice(0, 5) };
  },

  async createQuote(request): Promise<QuoteCreateResponse> {
    await simulate();
    const now = new Date();
    const text = request.text.trim();
    if (text.length === 0 || text.length > 2000) {
      throw new ApiError(400, { code: 'BAD_REQUEST', message: '문장을 입력해 주세요.' });
    }
    if (request.bookId !== null && request.book !== null) {
      throw new ApiError(400, { code: 'BOOK_CONFLICT', message: '책은 하나만 보낼 수 있습니다.' });
    }
    let book: BookSummary | null = null;
    if (request.bookId !== null) {
      const found =
        bookPool.find((b) => b.id === request.bookId) ?? store.manualBooks.find((b) => b.id === request.bookId);
      if (!found) {
        throw new ApiError(400, { code: 'BOOK_NOT_FOUND', message: '책을 찾을 수 없습니다.' });
      }
      book = { id: found.id, title: found.title, author: found.author };
    } else if (request.book !== null) {
      const title = request.book.title.trim();
      if (title.length === 0) {
        throw new ApiError(400, { code: 'BAD_REQUEST', message: '책 제목을 입력해 주세요.' });
      }
      const author = request.book.author?.trim() || null;
      book = { id: store.nextBookId++, title, author };
      store.manualBooks.push(book);
    }
    const first = request.firstReflection?.trim() ?? '';
    const reflections: ReflectionResponse[] = first
      ? [{ id: store.nextReflectionId++, body: first, reviewStageAtWrite: 0, createdAt: now.toISOString() }]
      : [];
    const quote: QuoteSummary = {
      id: store.nextQuoteId++,
      text,
      page: request.page,
      book,
      inputType: request.inputType,
      reviewStage: 0,
      reviewCount: 0,
      nextReviewAt: toIsoDate(addDays(now, 1)),
      lastReviewedAt: null,
      createdAt: now.toISOString(),
    };
    store.savedQuotes.unshift({ quote, reflections });
    return { quote, firstReflection: reflections[0] ?? null };
  },

  async addFirstReflection(quoteId, body) {
    await simulate();
    const saved = store.savedQuotes.find((s) => s.quote.id === quoteId);
    if (!saved) {
      throw new ApiError(404, { code: 'QUOTE_NOT_FOUND', message: '글귀를 찾을 수 없습니다.' });
    }
    const trimmed = body.trim();
    if (!trimmed) return null;
    const reflection: ReflectionResponse = {
      id: store.nextReflectionId++,
      body: trimmed,
      reviewStageAtWrite: 0,
      createdAt: new Date().toISOString(),
    };
    saved.reflections.push(reflection);
    return reflection;
  },
};
