// 앱 진입 관문: 세션(anonKey 교환)이 준비될 때까지 화면을 열지 않는다 (frontend-stack.md 2절 "진입(모든 화면)").
// 실패하면 "잠시 후 다시 열어 주세요" + 다시 시도. 홈 버튼은 없다 — 세션 없이는 아무 화면도 서버를 부를 수 없고(J2: 로컬 전용 모드 없음),
// 다시 시도가 유일한 다음 행동이다.
import { css } from '@emotion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { ensureSession, sessionMessages, type SessionOutcome } from '../api/session';
import { LoadingView, MessageView } from '../components/StatusView';

const page = css`
  min-height: 100dvh;
  display: grid;
  align-content: center;
  padding: 0 20px;
`;

type GateState = { phase: 'pending' } | { phase: 'ready' } | { phase: 'failed'; message: string };

export function SessionGate({
  children,
  ensure = ensureSession,
}: {
  children: ReactNode;
  /** 테스트용. 기본은 api/session.ts 의 ensureSession */
  ensure?: () => Promise<SessionOutcome>;
}) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<GateState>({ phase: 'pending' });

  useEffect(() => {
    let cancelled = false;
    void ensure().then((outcome) => {
      if (cancelled) return;
      setState(
        outcome.status === 'ready' ? { phase: 'ready' } : { phase: 'failed', message: outcome.message },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, ensure]);

  if (state.phase === 'ready') return <>{children}</>;

  return (
    <div css={page}>
      {state.phase === 'pending' ? (
        <LoadingView label="문장일기를 여는 중" />
      ) : (
        <MessageView
          role="alert"
          title={sessionMessages.failedTitle}
          description={state.message}
          onRetry={() => {
            setState({ phase: 'pending' });
            setAttempt((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
