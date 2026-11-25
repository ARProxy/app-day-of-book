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
} as const;

export function isApiError(error: unknown, code?: string): error is ApiError {
  if (!(error instanceof ApiError)) return false;
  return code === undefined || error.code === code;
}
