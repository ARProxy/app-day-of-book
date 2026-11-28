// 서버가 없을 때 쓰는 가짜 데이터. 모양은 src/api/types.ts 를 그대로 따른다.
// 서버의 FakeBookSearchClient(저작권 만료 한국 문학)와 같은 책을 쓴다 — 시안 D1·C1~C4·D2~D4의 예시와도 같다.
// 상태를 가진다: 곱씹기를 남기면 오늘의 문장이 DONE 으로 바뀌고 타임라인 끝에 붙는다. 저장·고치기·삭제·알림 설정·탈퇴도
// 이번 실행 동안 기억해서 시안처럼 끝까지 눌러 볼 수 있다 (새로 고침하면 처음으로 돌아간다).
import type { ReadingApi } from '../api/client';
import { ApiError } from '../api/errors';
import type {
  BookQuotesResponse,
  BookResponse,
  BookSummary,
  CaptureResponse,
  CaptureSpan,
  HomeResponse,
  MeResponse,
  MyBooksResponse,
  NotificationSettingResponse,
  PromptResponse,
  QuoteCreateResponse,
  QuoteDetailResponse,
  QuoteSummary,
  RecentBook,
  RecentQuote,
  ReflectionResponse,
  ReflectionResult,
  SessionResponse,
  StarterQuote,
  StarterResponse,
  TodayKind,
  TodayResponse,
} from '../api/types';
import { addDays, toIsoDate } from '../lib/dates';
import { FAKE_AUTH_CODE_PREFIX } from './fakeSession';

const books = {
  nim: { id: 1, title: '님의 침묵', author: '한용운' },
  sky: { id: 2, title: '하늘과 바람과 별과 시', author: '윤동주' },
  azalea: { id: 3, title: '진달래꽃', author: '김소월' },
  wings: { id: 4, title: '날개', author: '이상' },
} satisfies Record<string, BookSummary>;

/** 서버 FakeBookSearchClient.POOL 과 같은 8권. 앞 4권은 위 `books` 와 같은 id 다 */
const bookPool: BookResponse[] = [
  { id: 1, title: '님의 침묵', author: '한용운', publisher: '회동서관', coverUrl: null, source: 'FAKE' },
  {
    id: 2,
    title: '하늘과 바람과 별과 시',
    author: '윤동주',
    publisher: '정음사',
    coverUrl: null,
    source: 'FAKE',
  },
  { id: 3, title: '진달래꽃', author: '김소월', publisher: '매문사', coverUrl: null, source: 'FAKE' },
  { id: 4, title: '날개', author: '이상', publisher: '조광', coverUrl: null, source: 'FAKE' },
  { id: 5, title: '무정', author: '이광수', publisher: '신문관', coverUrl: null, source: 'FAKE' },
  { id: 6, title: '운수 좋은 날', author: '현진건', publisher: '개벽', coverUrl: null, source: 'FAKE' },
  { id: 7, title: '메밀꽃 필 무렵', author: '이효석', publisher: '조광', coverUrl: null, source: 'FAKE' },
  { id: 8, title: '사랑하는 까닭', author: '한용운', publisher: null, coverUrl: null, source: 'FAKE' },
];

/**
 * 시작 묶음 문장 (A1·A2 첫 체험, C1 STARTER). 서버 `V3__starter_quotes.sql`에 있는 문장을 쓴다.
 * 시안 A1 의 「서시」("죽는 날까지…")는 서버 선정 기준 2(죽음 묘사 제외, backend-design.md 9.1절)로 묶음에서 빠져 있어 쓰지 않는다.
 */
const starterQuote: StarterQuote = {
  id: 1,
  text: '별 하나에 추억과 별 하나에 사랑과 별 하나에 쓸쓸함과 별 하나에 동경과',
  author: '윤동주',
  work: '별 헤는 밤',
  question: '요즘 별 하나에 붙이고 싶은 이름이 있나요?',
};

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
  /**
   * 가짜 글자 추출(`POST /api/captures`)의 결과.
   * `marked`(기본): 서버 `FakeOcrClient`와 같은 네 줄 + 둘째 줄이 형광펜으로 표시된 구간 1개 ·
   * `unmarked`: 같은 글, 표시 없음(B3 빈 후보 상태) · `empty`: 글자를 하나도 못 읽음 ·
   * 오류 코드 문자열: 그 코드로 실패 (`IMAGE_TOO_LARGE`, `CAPTURE_LIMIT_EXCEEDED`, `IMAGE_UNREADABLE`, `UPSTREAM_ERROR`)
   */
  capture: 'marked' | 'unmarked' | 'empty' | string;
}

/** 글귀 1개와 그 생각들 (미리 들어 있는 것과 이번 실행에서 저장한 것 모두 이 모양) */
interface SavedQuote {
  quote: QuoteSummary;
  reflections: ReflectionResponse[];
}

/** D2 문장 고치기로 바뀐 값 (미리 들어 있는 글귀는 다시 만들어지므로 따로 기억한다) */
interface QuoteEdit {
  text: string;
  page: number | null;
  book: BookSummary | null;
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
  /** D2 에서 지운 글귀 id (soft delete 처럼 어디서도 보이지 않는다) */
  deletedQuoteIds: Set<number>;
  /** D2 에서 고친 글귀 */
  edits: Map<number, QuoteEdit>;
  /** 알림 시각. null 이면 꺼짐 */
  notifyTime: string | null;
  /** 동의했고 철회하지 않음 */
  notifyAgreed: boolean;
  /** D4 "내 문장 모두 지우기" 뒤 — 새 사용자처럼 글귀가 없고 오늘의 문장도 없다 */
  wiped: boolean;
  nextQuoteId: number;
  nextReflectionId: number;
  nextBookId: number;
}

const defaultScenario: FakeScenario = {
  todayKind: 'QUOTE',
  noRecentQuotes: false,
  notifyAgreed: false,
  failAll: false,
  capture: 'marked',
};

/**
 * 서버 `FakeOcrClient.LINES`(윤동주 「새로운 길」 앞 네 줄, 저작권 만료)와 같은 글. 서버 응답처럼 줄은 `\n`, 단어는 공백.
 * 표시 구간은 둘째 줄 전체(형광펜) — 미니앱이 "표시된 부분이 먼저 골라져 있는" B3 를 볼 수 있게
 */
const CAPTURE_LINE_1 = '내를 건너서 숲으로';
const CAPTURE_LINE_2 = '고개를 넘어서 마을로';
const CAPTURE_LINES = [CAPTURE_LINE_1, CAPTURE_LINE_2, '어제도 가고 오늘도 갈', '나의 길 새로운 길'];

const captureErrorStatus: Record<string, number> = {
  IMAGE_TOO_LARGE: 413,
  CAPTURE_LIMIT_EXCEEDED: 429,
  IMAGE_UNREADABLE: 400,
  UPSTREAM_ERROR: 502,
};

/**
 * 서버 상한(`app.capture.*`, D-I30): 파일 10MB, 2,500만 픽셀. 서버는 바이트 초과("이미지는 10MB까지 올릴 수 있습니다.")와
 * 픽셀 초과("이미지 해상도가 너무 큽니다.")를 다른 문구로 내지만 가짜는 코드 하나에 문구 하나라 둘을 합쳐 적는다.
 * 화면(CapturePhotoScreen)은 이 문구를 보이지 않고 코드로만 분기하므로 사용자에게 노출되지 않는다.
 */
const captureErrorMessage: Record<string, string> = {
  IMAGE_TOO_LARGE: '이미지가 너무 큽니다 (10MB 또는 2,500만 픽셀 초과).',
  CAPTURE_LIMIT_EXCEEDED: '오늘 올릴 수 있는 사진 수(50장)를 넘었습니다.',
  IMAGE_UNREADABLE: '이미지를 읽을 수 없습니다.',
  UPSTREAM_ERROR: '글자 추출 서비스가 응답하지 않습니다.',
};

let nextCaptureId = 1;

function buildFakeCapture(mode: FakeScenario['capture']): CaptureResponse {
  const captureId = nextCaptureId++;
  if (mode === 'empty') return { captureId, text: '', spans: [] };
  const text = CAPTURE_LINES.join('\n');
  if (mode === 'unmarked') return { captureId, text, spans: [] };
  const start = CAPTURE_LINE_1.length + 1;
  const spanText = CAPTURE_LINE_2;
  const firstWordIndex = CAPTURE_LINE_1.split(' ').length;
  const span: CaptureSpan = {
    text: spanText,
    start,
    end: start + spanText.length,
    firstWordIndex,
    lastWordIndex: firstWordIndex + spanText.split(' ').length - 1,
    marks: ['HIGHLIGHT'],
  };
  return { captureId, text, spans: [span] };
}

const FIRST_SAVED_QUOTE_ID = 201;
const FIRST_MANUAL_BOOK_ID = 101;

function freshStore(scenario: FakeScenario): FakeStore {
  return {
    scenario,
    reviewedToday: false,
    todayReflection: null,
    savedQuotes: [],
    manualBooks: [],
    deletedQuoteIds: new Set(),
    edits: new Map(),
    notifyTime: scenario.notifyAgreed ? '21:00' : null,
    notifyAgreed: scenario.notifyAgreed,
    wiped: false,
    nextQuoteId: FIRST_SAVED_QUOTE_ID,
    nextReflectionId: 1001,
    nextBookId: FIRST_MANUAL_BOOK_ID,
  };
}

let store: FakeStore = freshStore({ ...defaultScenario });

/** 테스트와 시연이 가짜 상태를 바꾸는 유일한 입구 */
export const fakeState = {
  reset(overrides: Partial<FakeScenario> = {}): void {
    store = freshStore({ ...defaultScenario, ...overrides });
  },
};

const TODAY_QUOTE_ID = 101;
/** 시안 C1 "세 번째로 돌아온 문장 · 3주 전 저장": 1·3·7일 뒤 세 번 돌아왔고(저장 때 첫 생각 포함 생각 3개), 오늘이 21일째 */
const SAVED_DAYS_AGO = 21;

function buildTodayQuote(now: Date): QuoteSummary {
  const done = store.reviewedToday;
  return applyEdit({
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
  });
}

function applyEdit(quote: QuoteSummary): QuoteSummary {
  const edit = store.edits.get(quote.id);
  return edit ? { ...quote, text: edit.text, page: edit.page, book: edit.book } : quote;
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

function todayAvailable(): boolean {
  return !store.wiped && !store.deletedQuoteIds.has(TODAY_QUOTE_ID);
}

export function buildFakeToday(now: Date = new Date()): TodayResponse {
  const date = toIsoDate(now);
  const kind = store.scenario.todayKind;
  if (kind === 'NONE' || (kind !== 'STARTER' && !todayAvailable())) {
    return { date, kind: 'NONE', quote: null, starter: null };
  }
  if (kind === 'STARTER') {
    return { date, kind: 'STARTER', quote: null, starter: { ...starterQuote } };
  }
  const quote = buildTodayQuote(now);
  const done = kind === 'DONE' || store.reviewedToday;
  return { date, kind: done ? 'DONE' : 'QUOTE', quote, starter: null };
}

function seedQuote(
  id: number,
  text: string,
  book: BookSummary,
  savedDaysAgo: number,
  nextInDays: number,
  reflectionBodies: string[],
  now: Date,
): SavedQuote {
  const reflections = reflectionBodies.map((body, i) => ({
    id: id * 10 + i,
    body,
    reviewStageAtWrite: i,
    createdAt: daysAgo(savedDaysAgo - i, now),
  }));
  return {
    quote: applyEdit({
      id,
      text,
      page: null,
      book,
      inputType: 'MANUAL',
      reviewStage: reflections.length,
      reviewCount: Math.max(0, reflections.length - 1),
      nextReviewAt: toIsoDate(addDays(now, nextInDays)),
      lastReviewedAt: reflections.length > 1 ? daysAgo(savedDaysAgo - reflections.length + 1, now) : null,
      createdAt: daysAgo(savedDaysAgo, now),
    }),
    reflections,
  };
}

/** 미리 들어 있는 글귀 (시안 D1 "최근 저장한 문장" 3개 + D3 의 네 번째 책 『날개』). 오늘의 문장이 첫 번째 */
function buildSeedQuotes(now: Date): SavedQuote[] {
  if (store.scenario.noRecentQuotes || store.wiped) return [];
  const todayReflections = buildPastReflections(now);
  if (store.todayReflection) todayReflections.push(store.todayReflection);
  const today: SavedQuote = { quote: buildTodayQuote(now), reflections: todayReflections };
  return [
    today,
    seedQuote(
      102,
      '별 하나에 추억과 별 하나에 사랑과 별 하나에 쓸쓸함과',
      books.sky,
      2,
      1,
      ['별마다 이름을 붙이던 밤이 나에게도 있었다.'],
      now,
    ),
    seedQuote(
      103,
      '나 보기가 역겨워 가실 때에는 말없이 고이 보내 드리우리다',
      books.azalea,
      4,
      3,
      ['보내 주는 쪽이 더 어른이다.', '말없이, 가 제일 어렵다.'],
      now,
    ),
    seedQuote(104, '한 번만 더 날아 보자꾸나.', books.wings, 9, 12, ['끝 문장인데 시작처럼 읽힌다.'], now),
  ].filter((s) => !store.deletedQuoteIds.has(s.quote.id));
}

/** 이번 실행에서 저장한 것(새것이 앞) + 미리 들어 있는 것. 지운 글귀는 빠진다 */
function allQuotes(now: Date): SavedQuote[] {
  const saved = store.savedQuotes.filter((s) => !store.deletedQuoteIds.has(s.quote.id));
  return [...saved, ...buildSeedQuotes(now)];
}

function toRecent({ quote, reflections }: SavedQuote): RecentQuote {
  return {
    id: quote.id,
    text: quote.text,
    book: quote.book,
    reflectionCount: reflections.length,
    nextReviewAt: quote.nextReviewAt,
    createdAt: quote.createdAt,
  };
}

/** 서버 `GET /api/home` 과 같이 최근 5개. 이번 실행에서 저장한 글귀가 맨 앞에 온다 */
const HOME_RECENT_LIMIT = 5;

export function buildFakeHome(now: Date = new Date()): HomeResponse {
  return {
    today: buildFakeToday(now),
    recentQuotes: allQuotes(now).map(toRecent).slice(0, HOME_RECENT_LIMIT),
    // 기본은 알림을 거절한 사용자 → 홈에 찜하기 안내가 보인다 (시안 D1 메모)
    notification: { notifyTime: store.notifyTime, notifyAgreed: store.notifyAgreed },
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

function notFound(): ApiError {
  return new ApiError(404, { code: 'QUOTE_NOT_FOUND', message: '글귀를 찾을 수 없습니다.' });
}

function findBook(bookId: number): BookSummary | null {
  const pooled = bookPool.find((b) => b.id === bookId);
  if (pooled) return { id: pooled.id, title: pooled.title, author: pooled.author };
  return store.manualBooks.find((b) => b.id === bookId) ?? null;
}

function notificationResponse(): NotificationSettingResponse {
  return {
    notifyTime: store.notifyTime,
    notifyAgreed: store.notifyAgreed,
    notifyAgreedAt: store.notifyAgreed ? new Date().toISOString() : null,
    notifyRevokedAt: null,
  };
}

/** 가짜 모드에서 세션을 교환한 횟수 (테스트가 "재사용했는가" 를 확인할 때) */
export const fakeSessionStats = { exchanges: 0 };

/**
 * 가짜 `POST /api/session`. 서버 FakeTossUserClient 와 같은 규칙으로 코드를 검사한다 (`fake:` 로 시작, anonKey 가 비어 있지 않음).
 * ReadingApi 밖에 두는 이유: 인증이 필요 없는 유일한 API 이고 api/session.ts 가 client.ts 를 거치지 않고 부른다.
 */
export async function fakeCreateSession(authCode: string): Promise<SessionResponse> {
  await simulate();
  const body = authCode.startsWith(FAKE_AUTH_CODE_PREFIX) ? authCode.slice(FAKE_AUTH_CODE_PREFIX.length) : '';
  const anonKey = body.split('#')[0] ?? '';
  if (!anonKey) {
    throw new ApiError(401, { code: 'UNAUTHORIZED', message: '인증 코드가 올바르지 않습니다.' });
  }
  fakeSessionStats.exchanges += 1;
  const now = new Date();
  return {
    token: `fake-token-${anonKey}-${now.getTime().toString(36)}`,
    expiresAt: addDays(now, 30).toISOString(),
    newUser: store.wiped || store.scenario.noRecentQuotes,
  };
}

export const fakeApi: ReadingApi = {
  async getHome() {
    await simulate();
    return buildFakeHome();
  },

  async getStarter(): Promise<StarterResponse> {
    await simulate();
    return { date: toIsoDate(new Date()), starter: { ...starterQuote } };
  },

  async getToday() {
    await simulate();
    return buildFakeToday();
  },

  async getPrompt(quoteId): Promise<PromptResponse> {
    await simulate();
    if (quoteId !== TODAY_QUOTE_ID || !todayAvailable()) throw notFound();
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
    if (quoteId !== TODAY_QUOTE_ID || !todayAvailable()) throw notFound();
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
    const found = allQuotes(new Date()).find((s) => s.quote.id === quoteId);
    if (!found) throw notFound();
    return { quote: found.quote, reflections: [...found.reflections] };
  },

  async updateQuote(quoteId, request): Promise<QuoteSummary> {
    await simulate();
    const now = new Date();
    const found = allQuotes(now).find((s) => s.quote.id === quoteId);
    if (!found) throw notFound();
    const text = request.text.trim();
    if (text.length === 0 || text.length > 2000) {
      throw new ApiError(400, { code: 'BAD_REQUEST', message: '문장을 입력해 주세요.' });
    }
    if (request.bookId !== null && request.book !== null) {
      throw new ApiError(400, { code: 'BOOK_CONFLICT', message: '책은 하나만 보낼 수 있습니다.' });
    }
    let book: BookSummary | null = null;
    if (request.bookId !== null) {
      book = findBook(request.bookId);
      if (!book) throw new ApiError(400, { code: 'BOOK_NOT_FOUND', message: '책을 찾을 수 없습니다.' });
    } else if (request.book !== null) {
      book = {
        id: store.nextBookId++,
        title: request.book.title.trim(),
        author: request.book.author?.trim() || null,
      };
      store.manualBooks.push(book);
    }
    const edit: QuoteEdit = { text, page: request.page, book };
    const saved = store.savedQuotes.find((s) => s.quote.id === quoteId);
    if (saved) {
      saved.quote = { ...saved.quote, ...edit };
      return saved.quote;
    }
    store.edits.set(quoteId, edit);
    return { ...found.quote, ...edit };
  },

  async deleteQuote(quoteId) {
    await simulate();
    const found = allQuotes(new Date()).find((s) => s.quote.id === quoteId);
    if (!found) throw notFound();
    store.deletedQuoteIds.add(quoteId);
  },

  async createCapture(image): Promise<CaptureResponse> {
    await simulate();
    if (image.size === 0) {
      throw new ApiError(400, { code: 'IMAGE_UNREADABLE', message: '이미지를 읽을 수 없습니다.' });
    }
    const mode = store.scenario.capture;
    const status = captureErrorStatus[mode];
    if (status)
      throw new ApiError(status, {
        code: mode,
        message: captureErrorMessage[mode] ?? '글자를 읽지 못했습니다.',
      });
    return buildFakeCapture(mode);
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
    // 내 글귀가 최근에 붙은 순 (allQuotes 가 이미 새것이 앞)
    return { books: groupByBook(allQuotes(new Date())).slice(0, 5) };
  },

  async getMyBooks(): Promise<MyBooksResponse> {
    await simulate();
    const quotes = allQuotes(new Date());
    // 서버 `GET /api/books/mine`: 글귀 많은 순
    const books = groupByBook(quotes).sort((a, b) => b.quoteCount - a.quoteCount);
    return { books, withoutBook: quotes.filter((q) => q.quote.book === null).length };
  },

  async getBookQuotes(bookId): Promise<BookQuotesResponse> {
    await simulate();
    const quotes = allQuotes(new Date()).filter((s) => (s.quote.book?.id ?? null) === bookId);
    const book = bookId === null ? null : (quotes[0]?.quote.book ?? findBook(bookId));
    if (bookId !== null && !book) {
      throw new ApiError(404, { code: 'BOOK_NOT_FOUND', message: '책을 찾을 수 없습니다.' });
    }
    return { book, quotes: quotes.map(toRecent) };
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
      book = findBook(request.bookId);
      if (!book) throw new ApiError(400, { code: 'BOOK_NOT_FOUND', message: '책을 찾을 수 없습니다.' });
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
    if (!saved) throw notFound();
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

  async getMe(): Promise<MeResponse> {
    await simulate();
    return {
      notifyTime: store.notifyTime,
      notifyAgreed: store.notifyAgreed,
      onboarded: allQuotes(new Date()).length > 0,
      createdAt: daysAgo(SAVED_DAYS_AGO, new Date()),
    };
  },

  async updateNotification(request): Promise<NotificationSettingResponse> {
    await simulate();
    if (request.enabled) {
      if (!request.notifyTime) {
        throw new ApiError(400, {
          code: 'NOTIFY_TIME_REQUIRED',
          message: '알림을 켜려면 알림 시각(HH:mm)이 필요합니다.',
        });
      }
      store.notifyTime = request.notifyTime.slice(0, 5);
      store.notifyAgreed = true;
    } else {
      store.notifyTime = null;
      store.notifyAgreed = false;
    }
    return notificationResponse();
  },

  async deleteMe() {
    await simulate();
    // 서버는 users 행을 지우고 cascade 로 전부 지운다. 같은 anonKey 로 다시 들어오면 새 사용자
    store = freshStore({ ...store.scenario, notifyAgreed: false });
    store.wiped = true;
  },
};

/** 글귀 목록을 책별로 묶는다 (처음 나온 순서 유지) */
function groupByBook(quotes: SavedQuote[]): RecentBook[] {
  const byId = new Map<number, RecentBook>();
  for (const { quote } of quotes) {
    const book = quote.book;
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
      lastQuoteAt: quote.createdAt,
    });
  }
  return [...byId.values()];
}
