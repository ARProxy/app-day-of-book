import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import { useState, type ReactNode } from 'react';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, refetchOnWindowFocus: false },
    },
  });
}

/** 루트 Provider: TDS(앱인토스용) + TanStack Query. 라우터는 App 에서 감싼다 */
export function Providers({ children, queryClient }: { children: ReactNode; queryClient?: QueryClient }) {
  const [client] = useState(() => queryClient ?? createQueryClient());
  return (
    <TDSMobileAITProvider>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </TDSMobileAITProvider>
  );
}
