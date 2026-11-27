// 서버 설계 5절(reading/tech/backend-design.md)과 서버 record 들(reading/server/.../home, review, quote, reflection, user)에 1:1로 맞춘 응답 모양.
// 서버가 바뀌면 이 파일과 src/fake/ 의 가짜 데이터를 함께 고친다.

/** ISO 날짜 `YYYY-MM-DD` (서버 LocalDate) */
export type IsoDate = string;
/** ISO 시각 (서버 Instant) */
export type IsoInstant = string;
/** `HH:mm` 또는 `HH:mm:ss` (서버 LocalTime) */
export type LocalTime = string;

export interface BookSummary {
  id: number;
  title: string;
  author: string | null;
}

/** 서버 enum InputType 과 같다: 종이책 사진 · 전자책 스크린샷 · 직접 입력 · 시작 묶음 문장을 내 문장으로 담음 */
export type InputType = 'PHOTO' | 'SCREENSHOT' | 'MANUAL' | 'STARTER';

/** 서버 enum MarkType: 형광펜 · 밑줄 */
export type MarkType = 'HIGHLIGHT' | 'UNDERLINE';

/**
 * `POST /api/captures` 응답의 표시된 구간 후보 1개 (서버 CaptureResponse.Span).
 * `text === CaptureResponse.text.substring(start, end)`. 줄을 넘으면 `\n`이 들어 있다
 */
export interface CaptureSpan {
  text: string;
  /** 전체 글에서의 시작 위치(포함) */
  start: number;
  /** 끝 위치(제외) */
  end: number;
  firstWordIndex: number;
  lastWordIndex: number;
  marks: MarkType[];
}

/**
 * `POST /api/captures` 응답 (200, 서버 CaptureResponse). 이미지 1장 → OCR 전체 글 + 표시된 구간 후보 (B2 → B3).
 * `text`는 줄을 `\n`, 단어를 공백으로 이은 전체 글. 표시가 없으면 `spans`는 빈 목록이고 B3가 전체 글만 보여 준다.
 * 서버는 이미지도 글도 저장하지 않는다 — `captureId`는 통계 행 번호(문제 추적용)
 */
export interface CaptureResponse {
  captureId: number;
  text: string;
  spans: CaptureSpan[];
}

/** `GET /api/books?query=` 결과의 책 1권 (서버 BookResponse). `id`를 글귀 저장에 보낸다 */
export interface BookResponse {
  id: number;
  title: string;
  author: string | null;
  publisher: string | null;
  coverUrl: string | null;
  source: string;
}

/** `GET /api/books/recent` 의 책 1권 (서버 BookUsage): 내 글귀가 최근에 붙은 순 */
export interface RecentBook {
  id: number;
  title: string;
  author: string | null;
  publisher: string | null;
  coverUrl: string | null;
  quoteCount: number;
  lastQuoteAt: IsoInstant | null;
}

export interface BookListResponse {
  books: BookResponse[];
}

export interface RecentBooksResponse {
  books: RecentBook[];
}

/** 검색에 없어 직접 적은 책 (서버 QuoteCreateRequest.ManualBook). 지은이는 선택 */
export interface ManualBook {
  title: string;
  author: string | null;
}

/** `POST /api/quotes` 요청 (B4에서 저장). `bookId`와 `book`은 함께 보내지 않는다 (400 BOOK_CONFLICT) */
export interface QuoteCreateRequest {
  text: string;
  inputType: InputType;
  bookId: number | null;
  book: ManualBook | null;
  page: number | null;
  firstReflection: string | null;
}

/** `POST /api/quotes` 응답 (201). `quote.nextReviewAt`이 B5의 "내일 다시 돌아와요" */
export interface QuoteCreateResponse {
  quote: QuoteSummary;
  firstReflection: ReflectionResponse | null;
}

export interface QuoteSummary {
  id: number;
  text: string;
  page: number | null;
  book: BookSummary | null;
  inputType: InputType;
  reviewStage: number;
  reviewCount: number;
  nextReviewAt: IsoDate | null;
  lastReviewedAt: IsoInstant | null;
  createdAt: IsoInstant;
}

export type TodayKind = 'QUOTE' | 'DONE' | 'STARTER' | 'NONE';

/** 시작 묶음 문장. 내 글귀가 아니라 생각을 저장할 수 없다 */
export interface StarterQuote {
  id: number;
  text: string;
  author: string;
  work: string;
  question: string;
}

/** `GET /api/starter` (A1·A2). `/api/today`의 STARTER 와 같은 문장(같은 사용자·같은 날). 시작 묶음이 비어 있으면 `starter`는 null (서버 StarterController.StarterResponse) */
export interface StarterResponse {
  date: IsoDate;
  starter: StarterQuote | null;
}

/** `GET /api/today` (C1). `quote.reviewCount + 1`이 "N번째로 돌아온 문장" */
export interface TodayResponse {
  date: IsoDate;
  kind: TodayKind;
  quote: QuoteSummary | null;
  starter: StarterQuote | null;
}

export interface RecentQuote {
  id: number;
  text: string;
  book: BookSummary | null;
  reflectionCount: number;
  nextReviewAt: IsoDate | null;
  createdAt: IsoInstant;
}

/** `notifyTime`이 null이면 알림 끔. `notifyAgreed`는 동의했고 철회하지 않음 */
export interface NotificationStatus {
  notifyTime: LocalTime | null;
  notifyAgreed: boolean;
}

export interface HomeResponse {
  today: TodayResponse | null;
  recentQuotes: RecentQuote[];
  notification: NotificationStatus;
}

/** `GET /api/quotes/{id}/prompt` (C2). `model`은 어느 생성기가 만든 질문인지 */
export interface PromptResponse {
  quoteId: number;
  reviewStage: number;
  question: string;
  model: string;
  createdAt: IsoInstant;
}

/** 타임라인의 생각 1개 (C3·D2). `reviewStageAtWrite` 0은 저장할 때 남긴 첫 생각 */
export interface ReflectionResponse {
  id: number;
  body: string;
  reviewStageAtWrite: number;
  createdAt: IsoInstant;
}

/** `POST /api/quotes/{id}/reflections` 요청. `body`가 null·공백이면 건너뛰기 */
export interface ReflectionRequest {
  body: string | null;
}

/** 곱씹기를 마친 결과 (C3·C4). `skipped`면 `reflection`은 null */
export interface ReflectionResult {
  skipped: boolean;
  reflection: ReflectionResponse | null;
  reviewStage: number;
  reviewCount: number;
  nextReviewAt: IsoDate;
}

/** `GET /api/quotes/{id}` (C3·D2). 생각은 오래된 순 */
export interface QuoteDetailResponse {
  quote: QuoteSummary;
  reflections: ReflectionResponse[];
}

/** `PATCH /api/quotes/{id}` 요청 (D2 문장 고치기). 폼 전체를 보낸다 — null 은 "없음으로 바꿈" (서버 QuoteUpdateRequest) */
export interface QuoteUpdateRequest {
  text: string;
  bookId: number | null;
  book: ManualBook | null;
  page: number | null;
}

/** `GET /api/books/mine` (D3). 글귀 많은 순, 지운 글귀 제외. `withoutBook`은 책 없는 글귀 수 (서버 BookService.MyBooksResponse) */
export interface MyBooksResponse {
  books: RecentBook[];
  withoutBook: number;
}

/**
 * D3 에서 책을 누르면 보이는 그 책의 글귀 목록. 서버에는 아직 없는 API 다 (backend-design.md 5.1절 "나중": D3 가 책을 누르면
 * 어디로 가는지 정해지지 않아 만들지 않았다). 서버 경로는 `GET /api/quotes?bookId=` 로 **제안**하고 가짜 데이터로 먼저 만든다.
 */
export interface BookQuotesResponse {
  book: BookSummary | null;
  quotes: RecentQuote[];
}

/** `GET /api/me` (D4). anonKey 는 오지 않는다 (서버 MeController.MeResponse) */
export interface MeResponse {
  notifyTime: LocalTime | null;
  notifyAgreed: boolean;
  onboarded: boolean;
  createdAt: IsoInstant;
}

/** `PUT /api/settings/notification` 요청. 켜기인데 시각이 없으면 400 NOTIFY_TIME_REQUIRED */
export interface NotificationSettingRequest {
  enabled: boolean;
  notifyTime: LocalTime | null;
}

export interface NotificationSettingResponse {
  notifyTime: LocalTime | null;
  notifyAgreed: boolean;
  notifyAgreedAt: IsoInstant | null;
  notifyRevokedAt: IsoInstant | null;
}

/** `POST /api/session` 요청 (서버 SessionController.SessionRequest). `authCode` 는 SDK `User.createAnonymousKeyAuthCode()` 의 `code` */
export interface SessionRequest {
  authCode: string;
}

/**
 * `POST /api/session` 응답 (201, 서버 SessionController.SessionResponse). 인증이 필요 없는 유일한 API.
 * `token` 은 이후 모든 요청의 `Authorization: Bearer`, `expiresAt` 은 만료 시각(UTC, 기본 30일), `newUser` 는 처음 온 사용자
 */
export interface SessionResponse {
  token: string;
  expiresAt: IsoInstant;
  newUser: boolean;
}

/** 서버 오류 본문 `{code, message}` (서버 설계 5.1절 ApiExceptionHandler) */
export interface ApiErrorBody {
  code: string;
  message: string;
}
