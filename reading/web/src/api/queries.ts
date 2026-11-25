import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { QuoteCreateRequest, ReflectionRequest } from './types';

export const queryKeys = {
  home: ['home'] as const,
  today: ['today'] as const,
  prompt: (quoteId: number) => ['quotes', quoteId, 'prompt'] as const,
  quote: (quoteId: number) => ['quotes', quoteId] as const,
  recentBooks: ['books', 'recent'] as const,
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
