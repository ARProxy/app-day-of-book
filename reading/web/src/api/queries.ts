import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export const queryKeys = {
  home: ['home'] as const,
};

/** D1 홈. 돌아온 문장은 하루 단위로 바뀌므로 열 때마다 새로 받는다 (frontend-stack.md 5절) */
export function useHomeQuery() {
  return useQuery({
    queryKey: queryKeys.home,
    queryFn: () => api.getHome(),
    staleTime: 0,
  });
}
