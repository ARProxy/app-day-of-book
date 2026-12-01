// D-I21: D4 "내 문장 모두 지우기"(탈퇴) → 세션 삭제 → 홈 → A1 통합 테스트.
// 다른 흐름 테스트와 달리 세션 관문(SessionGate)까지 실제 모듈(api/session.ts + 가짜 교환)로 돌려,
// 탈퇴 뒤 토큰이 메모리·localStorage 에서 사라지고 "앱을 다시 열면" 같은 anonKey 로 새 사용자 세션을 받는지 확인한다.
import { QueryClient } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession, ensureSession, getSessionToken, readStoredSession } from '../api/session';
import { fakeLatencyMs, fakeSessionStats, fakeState, type FakeScenario } from '../fake/fakeApi';
import { fakeAnonKey, resetFakeAnonKey } from '../fake/fakeSession';
import { hasFinishedIntro, markIntroFinished } from '../lib/intro';
import { hasAskedNotification, markNotificationAsked } from '../lib/notificationAsk';
import { LegacyAppRoutes as AppRoutes } from './legacyRoutes';
import { Providers } from './Providers';

// 옛 화면(v0.2 D4 → 홈 → A1) 단위 테스트. 2026-12-01 홈이 home-v3 피드로 바뀌어 옛 홈·A1 은 실제 라우트에서 빠졌고,
// 코드가 남아 있는 동안 legacyRoutes.tsx 로 검증한다. 세션 관문(SessionGate) 검증은 라우트 표와 무관하게 유효하다
import { SessionGate } from './SessionGate';

/** 지나간 주소를 순서대로 기록한다 ("홈을 거쳐" 갔는지 보기 위해) */
function LocationSpy({ visited }: { visited: string[] }) {
  const location = useLocation();
  useEffect(() => {
    visited.push(location.pathname);
  }, [location.pathname, visited]);
  return null;
}

/** App.tsx 와 같은 구성(Providers → SessionGate → Router → AppRoutes). BrowserRouter 만 MemoryRouter 로 바꿨다 */
function renderAppWithGate(initialPath: string, visited: string[], scenario: Partial<FakeScenario> = {}) {
  fakeState.reset(scenario);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Providers queryClient={client}>
      <SessionGate>
        <MemoryRouter initialEntries={[initialPath]}>
          <LocationSpy visited={visited} />
          <AppRoutes />
        </MemoryRouter>
      </SessionGate>
    </Providers>,
  );
}

const A1_HEADING = /읽은 문장이\s*다시 돌아와요/;

describe('탈퇴 흐름 D4 모두 지우기 → 세션 삭제 → 홈 → A1 (D-I21)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
    fakeSessionStats.exchanges = 0;
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearSession();
    resetFakeAnonKey();
  });

  it('지우면 토큰이 메모리·기기에서 사라지고, 홈을 거쳐 A1 로 가며, 다시 열면 같은 anonKey 로 새 사용자 세션을 받는다', async () => {
    const user = userEvent.setup();
    // 첫 화면을 끝내고 알림도 물어본, 문장이 있는 기존 사용자
    markIntroFinished();
    markNotificationAsked();
    const visited: string[] = [];
    renderAppWithGate('/settings', visited);

    // 세션 관문: 가짜 교환 1번 → 토큰이 메모리와 localStorage 에 있다
    expect(await screen.findByRole('heading', { name: '설정' })).toBeInTheDocument();
    expect(await screen.findByText('내 문장 모두 지우기')).toBeInTheDocument();
    expect(fakeSessionStats.exchanges).toBe(1);
    const tokenBefore = getSessionToken();
    expect(tokenBefore).toMatch(/^fake-token-/);
    expect(readStoredSession()?.token).toBe(tokenBefore);
    const anonKey = fakeAnonKey();

    // D4: 내 문장 모두 지우기 → 확인 상자 → 모두 지우기
    await user.click(screen.getByText('내 문장 모두 지우기'));
    const dialog = await screen.findByRole('alertdialog', { name: '내 문장 모두 지우기' });
    await user.click(within(dialog).getByRole('button', { name: '모두 지우기' }));

    // A1 에 도착
    expect(await screen.findByRole('heading', { name: A1_HEADING })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '설정' })).not.toBeInTheDocument();

    // 세션이 지워졌다 (서버가 세션을 함께 지우므로 옛 토큰은 쓸 수 없다)
    expect(getSessionToken()).toBeNull();
    expect(readStoredSession()).toBeNull();
    // 기기의 "첫 화면 끝냄"·"알림 물어봄" 표시도 지워져 새 사용자다
    expect(hasFinishedIntro()).toBe(false);
    expect(hasAskedNotification()).toBe(false);
    // 홈을 거쳐 갔다: 설정 → 홈 → A1 (둘 다 replace 라 뒤로 가도 설정으로 돌아가지 않는다)
    expect(visited).toEqual(['/settings', '/', '/welcome']);

    // A1 은 막다른 곳이 아니다: CTA 가 A2 로 간다
    await user.click(await screen.findByRole('button', { name: '이 문장 곱씹어 보기' }));
    expect(await screen.findByRole('heading', { name: '곱씹기' })).toBeInTheDocument();

    // "앱을 다시 열면": 세션 관문이 다시 교환한다 → 같은 기기(anonKey)인데 서버는 새 사용자로 답한다
    const reopened = await ensureSession();
    expect(reopened).toEqual({ status: 'ready', reused: false, newUser: true });
    expect(fakeSessionStats.exchanges).toBe(2);
    expect(getSessionToken()).not.toBe(tokenBefore);
    expect(getSessionToken()).toContain(anonKey);
    expect(fakeAnonKey()).toBe(anonKey);
  });

  it('지우기에 실패하면 설정에 남아 안내를 보여 주고 세션은 그대로다 (취소 → 뒤로 → 홈)', async () => {
    const user = userEvent.setup();
    markIntroFinished();
    const visited: string[] = [];
    renderAppWithGate('/settings', visited);

    await user.click(await screen.findByText('내 문장 모두 지우기'));
    const dialog = await screen.findByRole('alertdialog', { name: '내 문장 모두 지우기' });
    const tokenBefore = getSessionToken();
    expect(tokenBefore).not.toBeNull();

    // 설정은 이미 불러왔고, 지우기 요청만 실패한다
    fakeState.reset({ failAll: true });
    await user.click(within(dialog).getByRole('button', { name: '모두 지우기' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('지우지 못했어요');

    // 아무것도 지워지지 않았다
    expect(getSessionToken()).toBe(tokenBefore);
    expect(readStoredSession()?.token).toBe(tokenBefore);
    expect(hasFinishedIntro()).toBe(true);
    expect(screen.getByRole('heading', { name: '설정' })).toBeInTheDocument();

    // 취소 → 상자가 닫히고, 뒤로 ‹ 가 홈으로 간다 (막다른 곳 없음)
    await user.click(within(dialog).getByRole('button', { name: '취소' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    fakeState.reset();
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByText('최근 저장한 문장')).toBeInTheDocument();
    expect(visited).toEqual(['/settings', '/']);
  });
});
