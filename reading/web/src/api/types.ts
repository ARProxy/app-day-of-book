// 서버 설계 5절(reading/tech/backend-design.md)과 서버 record 들(reading/server/.../home, review, quote, book)에 1:1로 맞춘 응답 모양.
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

export type InputType = 'CAMERA' | 'SCREENSHOT' | 'MANUAL';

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

/** 서버 오류 본문 `{code, message}` (서버 설계 5.1절 ApiExceptionHandler) */
export interface ApiErrorBody {
  code: string;
  message: string;
}
