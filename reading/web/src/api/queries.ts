import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { ReflectionRequest } from './types';

export const queryKeys = {
  home: ['home'] as const,
  today: ['today'] as const,
  prompt: (quoteId: number) => ['quotes', quoteId, 'prompt'] as const,
  quote: (quoteId: number) => ['quotes', quoteId] as const,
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
