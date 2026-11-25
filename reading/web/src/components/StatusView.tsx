// 불러오는 중·오류·빈 상태를 한 모양으로. 모든 화면에서 홈으로 돌아갈 길을 남긴다 (출시 기준 "막다른 곳 없음").
import { css } from '@emotion/react';
import { Button, Loader, Text } from '@toss/tds-mobile';
import type { ReactNode } from 'react';

const centered = css`
  display: grid;
  place-items: center;
  gap: 12px;
  padding: 48px 0;
  text-align: center;
`;

export function LoadingView({ label = '불러오는 중' }: { label?: string }) {
  return (
    <div css={centered} role="status" aria-live="polite">
      <Loader size="medium" />
      <Text typography="t6" color="#8b95a1">
        {label}
      </Text>
    </div>
  );
}

export function MessageView({
  title,
  description,
  onRetry,
  onHome,
  role = 'status',
  children,
}: {
  title: string;
  description?: string;
  onRetry?: () => void;
  onHome?: () => void;
  role?: 'status' | 'alert';
  children?: ReactNode;
}) {
  return (
    <div css={centered} role={role}>
      <Text typography="t5" fontWeight="semibold">
        {title}
      </Text>
      {description ? (
        <Text typography="t6" color="#8b95a1">
          {description}
        </Text>
      ) : null}
      {children}
      {onRetry ? (
        <Button size="medium" variant="weak" onClick={onRetry}>
          다시 시도
        </Button>
      ) : null}
      {onHome ? (
        <Button
          size="medium"
          variant={onRetry ? 'weak' : 'fill'}
          color={onRetry ? 'dark' : 'primary'}
          onClick={onHome}
        >
          홈으로
        </Button>
      ) : null}
    </div>
  );
}
