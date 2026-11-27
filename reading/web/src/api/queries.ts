import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clearIntro } from '../lib/intro';
import { clearNotificationAsked } from '../lib/notificationAsk';
import { api } from './client';
import { clearSession } from './session';
import type {
  NotificationSettingRequest,
  QuoteCreateRequest,
  QuoteUpdateRequest,
  ReflectionRequest,
} from './types';

export const queryKeys = {
  home: ['home'] as const,
  starter: ['starter'] as const,
  today: ['today'] as const,
  me: ['me'] as const,
  prompt: (quoteId: number) => ['quotes', quoteId, 'prompt'] as const,
  quote: (quoteId: number) => ['quotes', quoteId] as const,
  recentBooks: ['books', 'recent'] as const,
  myBooks: ['books', 'mine'] as const,
  bookQuotes: (bookId: number | null) => ['books', bookId ?? 'none', 'quotes'] as const,
  bookSearch: (query: string) => ['books', 'search', query] as const,
};

/** D1 홈. 돌아온 문장은 하루 단위로 바뀌므로 열 때마다 새로 받는다 (frontend-stack.md 5절) */
export function useHomeQuery() {
  return useQuery({
    queryKey: queryKeys.home,
    queryFn: () => api.getHome(),
    staleTime: 0,
  });
}

/** A1·A2 첫 체험 문장. 서버가 같은 날 같은 문장을 주므로 A1 → A2 사이에 다시 받지 않는다 */
export function useStarterQuery() {
  return useQuery({
    queryKey: queryKeys.starter,
    queryFn: () => api.getStarter(),
    staleTime: 60 * 60 * 1000,
  });
}

/** C1 오늘의 문장. 홈과 같은 이유로 열 때마다 새로 받는다 */
export function useTodayQuery() {
  return useQuery({
    queryKey: queryKeys.today,
    queryFn: () => api.getToday(),
    staleTime: 0,
  });
}

/** C2 곱씹기 질문. 서버가 캐시하므로 화면에서도 하루 동안은 다시 받지 않는다 */
export function usePromptQuery(quoteId: number | null) {
  return useQuery({
    queryKey: queryKeys.prompt(quoteId ?? 0),
    queryFn: () => api.getPrompt(quoteId as number),
    enabled: quoteId !== null,
    staleTime: 60 * 60 * 1000,
  });
}

/** C3·D2 문장 + 생각 타임라인 */
export function useQuoteQuery(quoteId: number | null) {
  return useQuery({
    queryKey: queryKeys.quote(quoteId ?? 0),
    queryFn: () => api.getQuote(quoteId as number),
    enabled: quoteId !== null,
    staleTime: 0,
  });
}

/**
 * B2 사진·스크린샷 → 글자 추출 (`POST /api/captures`). 응답(전체 글 + 구간 후보)은 B3 로 넘기는 화면 상태에만 두고
 * 캐시·localStorage 에 쓰지 않는다 (frontend-stack.md 3절 제약 5: 이미지와 OCR 글은 React 상태에만)
 */
export function useCaptureMutation() {
  return useMutation({
    mutationFn: (image: Blob) => api.createCapture(image),
  });
}

/** B4 최근 책. 저장 직후 바뀌므로 열 때마다 새로 받는다 */
export function useRecentBooksQuery() {
  return useQuery({
    queryKey: queryKeys.recentBooks,
    queryFn: () => api.getRecentBooks(),
    staleTime: 0,
  });
}

/** B4 책 검색. 검색어가 비어 있으면 부르지 않는다 (서버는 빈 검색어에 400). 같은 검색어는 잠시 캐시한다 */
export function useBookSearchQuery(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: queryKeys.bookSearch(trimmed),
    queryFn: () => api.searchBooks(trimmed),
    enabled: trimmed.length > 0,
    staleTime: 5 * 60 * 1000,
  });
}

/** B4 저장. 끝나면 홈·최근 책 캐시를 비워 B5→홈에서 새 문장이 보이게 한다 */
export function useCreateQuoteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: QuoteCreateRequest) => api.createQuote(request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.home }),
        queryClient.invalidateQueries({ queryKey: queryKeys.recentBooks }),
      ]);
    },
  });
}

/** B5 첫 생각 (선택). 홈의 "생각 N개"가 바뀌므로 홈 캐시를 비운다 */
export function useFirstReflectionMutation(quoteId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.addFirstReflection(quoteId, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.home }),
        queryClient.invalidateQueries({ queryKey: queryKeys.quote(quoteId) }),
      ]);
    },
  });
}

/** D3 내 책별 문장 수. 저장·삭제 뒤 바뀌므로 열 때마다 새로 받는다 */
export function useMyBooksQuery() {
  return useQuery({
    queryKey: queryKeys.myBooks,
    queryFn: () => api.getMyBooks(),
    staleTime: 0,
  });
}

/** D3 → 책 한 권의 글귀 목록 */
export function useBookQuotesQuery(bookId: number | null) {
  return useQuery({
    queryKey: queryKeys.bookQuotes(bookId),
    queryFn: () => api.getBookQuotes(bookId),
    staleTime: 0,
  });
}

/** D4 내 상태 (알림 시각·동의). 설정 화면을 열 때마다 새로 받는다 */
export function useMeQuery() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => api.getMe(),
    staleTime: 0,
  });
}

/** D2 문장 고치기. 이 문장·홈·책 목록 캐시를 비운다 */
export function useUpdateQuoteMutation(quoteId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: QuoteUpdateRequest) => api.updateQuote(quoteId, request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.quote(quoteId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.home }),
        queryClient.invalidateQueries({ queryKey: ['books'] }),
      ]);
    },
  });
}

/** D2 삭제. 지운 문장의 캐시는 버리고(removeQueries) 홈·오늘·책 목록은 다시 받는다 */
export function useDeleteQuoteMutation(quoteId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.deleteQuote(quoteId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: queryKeys.quote(quoteId) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.home }),
        queryClient.invalidateQueries({ queryKey: queryKeys.today }),
        queryClient.invalidateQueries({ queryKey: ['books'] }),
      ]);
    },
  });
}

/**
 * A4·D4 알림 켜기·끄기·시각. 홈(찜하기 안내 조건)과 내 상태 캐시를 다시 받는다.
 * A4 에서는 홈이 화면에 없어(비활성) 기본값이면 stale 표시만 남고 홈에 들어간 첫 렌더에 옛 값(찜하기 안내)이 잠깐 보인다 →
 * 비활성 캐시도 함께 다시 받아(`refetchType: 'all'`) 홈으로 넘어갈 때 이미 새 값이 있게 한다.
 */
export function useUpdateNotificationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: NotificationSettingRequest) => api.updateNotification(request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.me, refetchType: 'all' }),
        queryClient.invalidateQueries({ queryKey: queryKeys.home, refetchType: 'all' }),
      ]);
    },
  });
}

/**
 * D4 내 문장 모두 지우기(탈퇴). 끝나면 이 기기를 **새 사용자 상태**로 되돌린다 — 다음 요청부터 새 사용자다.
 * - 서버는 세션도 함께 지우므로(backend-design.md 3절) 들고 있던 토큰을 버린다 → 다음 요청이 같은 anonKey 로 새 세션을 받는다 (`newUser: true`)
 * - 첫 화면(A1~A4)을 끝낸 표시·알림을 물어본 표시도 지워 홈이 A1 부터 다시 보여 준다 (lib/intro.ts, lib/notificationAsk.ts)
 * - 캐시를 전부 비운다
 * 기기 정리를 화면(`mutate` 호출 지점 콜백)이 아니라 여기서 하는 이유: 호출 지점 콜백은 컴포넌트가 그 사이 언마운트되면 건너뛰지만
 * 이 `onSuccess` 는 항상 실행된다 (D-I21). 화면 이동만 화면이 맡는다 (SettingsScreen).
 */
export function useDeleteMeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.deleteMe(),
    onSuccess: () => {
      clearSession();
      clearIntro();
      clearNotificationAsked();
      queryClient.clear();
    },
  });
}

/** C2 남기기·건너뛰기. 끝나면 홈·오늘·이 문장의 캐시를 비워 C4→홈에서 "오늘 곱씹은 문장"이 보이게 한다 */
export function useReflectMutation(quoteId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ReflectionRequest) => api.postReflection(quoteId, request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.home }),
        queryClient.invalidateQueries({ queryKey: queryKeys.today }),
        queryClient.invalidateQueries({ queryKey: queryKeys.quote(quoteId) }),
      ]);
    },
  });
}
