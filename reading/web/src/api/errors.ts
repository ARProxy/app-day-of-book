// 서버 오류. client.ts 와 fake/fakeApi.ts 가 함께 쓰므로 따로 둔다 (둘이 서로 import 하면 순환이 생겨 `api` 가 TDZ 에 걸린다).
import type { ApiErrorBody } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.message ?? `서버 응답 ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body?.code ?? 'UNKNOWN';
  }
}

/** 서버 오류 코드 (서버 설계 5절). 화면은 이 상수로만 분기한다 */
export const apiErrorCodes = {
  quoteNotDue: 'QUOTE_NOT_DUE',
  quoteNotFound: 'QUOTE_NOT_FOUND',
  bookNotFound: 'BOOK_NOT_FOUND',
  bookConflict: 'BOOK_CONFLICT',
  badRequest: 'BAD_REQUEST',
  notifyTimeRequired: 'NOTIFY_TIME_REQUIRED',
  /** `POST /api/captures` 413: 10MB 또는 2,500만 픽셀 초과 (서버 `app.capture.max-image-bytes`·`max-pixels`, D-I30) */
  imageTooLarge: 'IMAGE_TOO_LARGE',
  /** `POST /api/captures` 429: 하루 50장 */
  captureLimitExceeded: 'CAPTURE_LIMIT_EXCEEDED',
  /** `POST /api/captures` 400: 빈 파일·지원하지 않는 형식·깨진 파일 */
  imageUnreadable: 'IMAGE_UNREADABLE',
  /** `POST /api/captures` 502: OCR 실패 */
  upstreamError: 'UPSTREAM_ERROR',
  /** 서버 응답이 제한 시간 안에 오지 않음 (클라이언트가 만든 코드, 서버에는 없다) */
  timeout: 'CLIENT_TIMEOUT',
} as const;

export function isApiError(error: unknown, code?: string): error is ApiError {
  if (!(error instanceof ApiError)) return false;
  return code === undefined || error.code === code;
}
