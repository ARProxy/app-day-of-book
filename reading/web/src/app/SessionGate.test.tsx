import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { sessionMessages, type SessionOutcome } from '../api/session';
import { Providers } from './Providers';
import { SessionGate } from './SessionGate';

function renderGate(outcomes: SessionOutcome[]) {
  let calls = 0;
  const ensure = () => {
    const outcome = outcomes[Math.min(calls, outcomes.length - 1)] as SessionOutcome;
    calls += 1;
    return Promise.resolve(outcome);
  };
  const result = render(
    <Providers>
      <SessionGate ensure={ensure}>
        <p>홈 화면</p>
      </SessionGate>
    </Providers>,
  );
  return { ...result, calls: () => calls };
}

describe('세션 관문 (앱 진입)', () => {
  it('세션이 준비되기 전에는 여는 중을 보여 주고, 준비되면 화면을 연다', async () => {
    renderGate([{ status: 'ready', reused: false, newUser: true }]);
    expect(screen.getByRole('status')).toHaveTextContent('문장일기를 여는 중');
    expect(await screen.findByText('홈 화면')).toBeInTheDocument();
  });

  it('실패하면 잠시 후 다시 + 다시 시도를 보여 주고, 다시 시도가 성공하면 화면을 연다', async () => {
    const user = userEvent.setup();
    const gate = renderGate([
      { status: 'failed', message: sessionMessages.failed },
      { status: 'ready', reused: false, newUser: false },
    ]);

    expect(await screen.findByRole('alert')).toHaveTextContent(sessionMessages.failedTitle);
    expect(screen.getByText(sessionMessages.failed)).toBeInTheDocument();
    expect(screen.queryByText('홈 화면')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('홈 화면')).toBeInTheDocument();
    expect(gate.calls()).toBe(2);
  });
});
