// 서버를 부르는 코드는 이 파일에만 둔다. 화면은 src/api/queries.ts 의 훅을 쓴다.
//
// ┌─ 가짜 ↔ 실제 서버를 바꾸는 지점 ─────────────────────────────────────────────┐
// │ VITE_API_BASE_URL 이 비어 있거나 VITE_API_MODE=fake 이면 src/fake/ 의 가짜 데이터, │
// │ 아니면 fetch 로 실제 서버(reading/server)를 부른다. 아래 `resolveApi()` 한 곳이다. │
// │ 세션(anonKey 교환)의 전환점은 src/api/session.ts 의 defaultSessionDeps().          │
// └──────────────────────────────────────────────────────────────────────────────┘

import { fakeApi } from '../fake/fakeApi';
import { apiBaseUrl, resolveApiMode } from './config';
import { ApiError, apiErrorCodes } from './errors';
import { ensureSession, getSessionToken, invalidateSession, type SessionDeps } from './session';
import type {
  ApiErrorBody,
  BookListResponse,
  BookQuotesResponse,
  CaptureResponse,
  HomeResponse,
  MeResponse,
  MyBooksResponse,
  NotificationSettingRequest,
  NotificationSettingResponse,
  PromptResponse,
  QuoteCreateRequest,
  QuoteCreateResponse,
  QuoteDetailResponse,
  QuoteSummary,
  QuoteUpdateRequest,
  RecentBooksResponse,
  ReflectionRequest,
  ReflectionResponse,
  ReflectionResult,
  StarterResponse,
  TodayResponse,
} from './types';

/** 서버 설계 5절의 경로와 1:1. 주석의 화면 코드는 시안 prototype.html */
export interface ReadingApi {
  /** D1 홈: 오늘의 문장, 최근 문장 5개, 알림 상태 (`GET /api/home`) */
  getHome(): Promise<HomeResponse>;
  /** A1·A2 첫 체험용 고전 문장 1개와 질문 (`GET /api/starter`). 생각은 저장할 수 없다 (시작 묶음은 내 글귀가 아님) */
  getStarter(): Promise<StarterResponse>;
  /** C1 오늘 돌아온 문장 (`GET /api/today`) */
  getToday(): Promise<TodayResponse>;
  /** C2 곱씹기 질문 (`GET /api/quotes/{id}/prompt`) */
  getPrompt(quoteId: number): Promise<PromptResponse>;
  /** C2·C3 생각 남기기 또는 건너뛰기 (`POST /api/quotes/{id}/reflections`). 돌아올 날이 아니면 409 QUOTE_NOT_DUE */
  postReflection(quoteId: number, request: ReflectionRequest): Promise<ReflectionResult>;
  /** C3·D2 문장 + 생각 타임라인 (`GET /api/quotes/{id}`) */
  getQuote(quoteId: number): Promise<QuoteDetailResponse>;
  /**
   * B2 사진·스크린샷 → 글자 추출 (`POST /api/captures`, `multipart/form-data`의 `image` 파트 1장).
   * 응답은 전체 글 + 표시된 구간 후보(B3). 서버는 이미지·글을 저장하지 않는다. 제한 시간 10초(backend-design.md 6.4절)를
   * 넘기면 `ApiError(code: CLIENT_TIMEOUT)` — 화면은 "직접 쓸게요"를 보인다 (frontend-stack.md 3절 제약 4).
   * 오류: 413 IMAGE_TOO_LARGE · 429 CAPTURE_LIMIT_EXCEEDED · 400 IMAGE_UNREADABLE · 502 UPSTREAM_ERROR
   */
  createCapture(image: Blob): Promise<CaptureResponse>;
  /** B4 책 검색 (`GET /api/books?query=`). 빈 검색어는 서버가 400 이므로 화면이 먼저 거른다 */
  searchBooks(query: string): Promise<BookListResponse>;
  /** B4 최근 책 — 내 글귀가 최근에 붙은 순 5권 (`GET /api/books/recent`) */
  getRecentBooks(): Promise<RecentBooksResponse>;
  /** B4→B5 글귀 저장 (`POST /api/quotes`) */
  createQuote(request: QuoteCreateRequest): Promise<QuoteCreateResponse>;
  /**
   * B5 저장 직후 남기는 첫 생각. 시안은 저장 완료 화면(B5)에서 첫 생각을 받지만 서버 `POST /api/quotes`는 저장과 함께만 받는다.
   * 그래서 저장 뒤에는 `POST /api/quotes/{id}/reflections` 로 보낸다 — 서버는 저장 당일(review_stage 0, 생각 없음)에
   * 이 요청을 201 로 받고 단계를 올리지 않는다 (D-I14, backend-design.md 5.2절). 두 번째 첫 생각·빈 값은 409 QUOTE_NOT_DUE.
   * 실패해도 글귀는 이미 저장돼 있다.
   */
  addFirstReflection(quoteId: number, body: string): Promise<ReflectionResponse | null>;
  /** D2 문장 고치기 (`PATCH /api/quotes/{id}`). 폼 전체를 보낸다. 간격 반복 상태·생각은 그대로 */
  updateQuote(quoteId: number, request: QuoteUpdateRequest): Promise<QuoteSummary>;
  /** D2 삭제 (`DELETE /api/quotes/{id}` → 204, soft delete). 없거나 남의 것·이미 지운 것은 404 QUOTE_NOT_FOUND */
  deleteQuote(quoteId: number): Promise<void>;
  /** D3 내 책별 문장 수 (`GET /api/books/mine`) */
  getMyBooks(): Promise<MyBooksResponse>;
  /**
   * D3 에서 책을 눌렀을 때 그 책의 글귀 목록. `bookId` 가 null 이면 책 없는 글귀.
   * **서버에 아직 없다** — `GET /api/quotes?bookId={id}` / `?bookId=none` 으로 제안 (backend 후보). 지금은 가짜 데이터만 응답한다.
   */
  getBookQuotes(bookId: number | null): Promise<BookQuotesResponse>;
  /** D4 내 상태 (`GET /api/me`) */
  getMe(): Promise<MeResponse>;
  /** A4·D4 알림 켜기·끄기·시각 (`PUT /api/settings/notification`). 켜기는 동의 창(`sdk/notification.ts`) 결과가 agreed 일 때만 보낸다 */
  updateNotification(request: NotificationSettingRequest): Promise<NotificationSettingResponse>;
  /** D4 내 문장 모두 지우기 = 탈퇴 (`DELETE /api/me` → 204). 세션도 함께 지워져 다음 요청부터 401, 같은 anonKey 로 다시 들어오면 새 사용자 */
  deleteMe(): Promise<void>;
}

export { ApiError, apiErrorCodes, isApiError } from './errors';
export { resolveApiMode, type ApiMode } from './config';

/** 서버가 세션을 모를 때(만료·탈퇴) 주는 오류 코드 (BearerAuthFilter) */
const UNAUTHORIZED = 401;

/** `POST /api/captures` 제한 시간. 서버 설계 6.4절 "동기 호출, 제한 시간 10초"와 같다 */
export const CAPTURE_TIMEOUT_MS = 10_000;

/** 멀티파트 요청의 파트 이름 (서버 CaptureController `@RequestPart("image")`) */
const CAPTURE_IMAGE_PART = 'image';

/**
 * 실제 서버 구현. 테스트가 `fetch` 와 세션 의존성을 바꿔 끼울 수 있게 내보낸다.
 * 모든 요청은 (1) 세션 토큰이 없으면 먼저 받고 (2) `Authorization: Bearer` 를 붙여 보내고
 * (3) 401 이면 **그 요청이 보낸 토큰만** 버리고 다시 받아 **한 번만** 다시 보낸다 (세션 만료·탈퇴 뒤 재진입, backend-design.md 3절).
 * 두 번째도 401 이면 그대로 ApiError 를 던진다 (화면의 오류 상태).
 * 동시 요청 여러 건이 함께 401 이어도 교환은 한 번이다: 먼저 온 401 이 교환을 시작하면 뒤의 401 은 그 교환을 함께 기다리고,
 * 교환이 이미 끝난 뒤에 도착한 401 은 (보낸 토큰 ≠ 지금 토큰) 새 토큰을 건드리지 않고 바로 재시도한다 (D-I20).
 */
export function createServerApi(
  baseUrl: string,
  options: { fetch?: typeof fetch; sessionDeps?: SessionDeps } = {},
): ReadingApi {
  const base = baseUrl.replace(/\/+$/, '');
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  const session = () => ensureSession(options.sessionDeps);

  async function send(path: string, init: RequestInit | undefined, token: string | null): Promise<Response> {
    const headers = new Headers(init?.headers);
    headers.set('Accept', 'application/json');
    // FormData 는 브라우저가 boundary 를 붙인 multipart Content-Type 을 직접 넣는다 — 우리가 정하면 boundary 가 빠져 415 가 난다
    if (init?.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return doFetch(`${base}${path}`, { ...init, headers });
  }

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    if (!getSessionToken()) await session();

    const sentWith = getSessionToken();
    let res: Response;
    try {
      res = await send(path, init, sentWith);
      if (res.status === UNAUTHORIZED) {
        if (sentWith) invalidateSession(sentWith);
        const outcome = await session();
        if (outcome.status === 'ready') res = await send(path, init, getSessionToken());
      }
    } catch (error) {
      // `init.signal` 의 제한 시간이 끝나면 fetch 가 AbortError/TimeoutError 를 던진다 → 화면이 분기할 수 있는 ApiError 로 바꾼다
      if (error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
        throw new ApiError(0, {
          code: apiErrorCodes.timeout,
          message: '서버 응답이 제한 시간을 넘었습니다.',
        });
      }
      throw error;
    }

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      throw new ApiError(res.status, body);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  return {
    getHome: () => request<HomeResponse>('/api/home'),
    getStarter: () => request<StarterResponse>('/api/starter'),
    getToday: () => request<TodayResponse>('/api/today'),
    getPrompt: (quoteId) => request<PromptResponse>(`/api/quotes/${quoteId}/prompt`),
    postReflection: (quoteId, body) =>
      request<ReflectionResult>(`/api/quotes/${quoteId}/reflections`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getQuote: (quoteId) => request<QuoteDetailResponse>(`/api/quotes/${quoteId}`),
    createCapture: (image) => {
      const form = new FormData();
      // 파일 이름은 서버가 쓰지 않지만 멀티파트 파일 파트가 되려면 있어야 한다 (이름이 없으면 폼 필드로 간다)
      form.append(CAPTURE_IMAGE_PART, image, 'capture');
      return request<CaptureResponse>('/api/captures', {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(CAPTURE_TIMEOUT_MS),
      });
    },
    searchBooks: (query) => request<BookListResponse>(`/api/books?query=${encodeURIComponent(query.trim())}`),
    getRecentBooks: () => request<RecentBooksResponse>('/api/books/recent'),
    createQuote: (body) =>
      request<QuoteCreateResponse>('/api/quotes', { method: 'POST', body: JSON.stringify(body) }),
    addFirstReflection: async (quoteId, body) => {
      const result = await request<ReflectionResult>(`/api/quotes/${quoteId}/reflections`, {
        method: 'POST',
        body: JSON.stringify({ body } satisfies ReflectionRequest),
      });
      return result.reflection;
    },
    updateQuote: (quoteId, body) =>
      request<QuoteSummary>(`/api/quotes/${quoteId}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteQuote: (quoteId) => request<void>(`/api/quotes/${quoteId}`, { method: 'DELETE' }),
    getMyBooks: () => request<MyBooksResponse>('/api/books/mine'),
    getBookQuotes: (bookId) =>
      request<BookQuotesResponse>(`/api/quotes?bookId=${bookId === null ? 'none' : bookId}`),
    getMe: () => request<MeResponse>('/api/me'),
    updateNotification: (body) =>
      request<NotificationSettingResponse>('/api/settings/notification', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    deleteMe: () => request<void>('/api/me', { method: 'DELETE' }),
  };
}

function resolveApi(): ReadingApi {
  const mode = resolveApiMode();
  if (mode === 'fake') return fakeApi;
  return createServerApi(apiBaseUrl());
}

/** 앱 전체가 쓰는 API 구현. 모듈 로드 시점에 한 번 고른다 */
export const api: ReadingApi = resolveApi();
