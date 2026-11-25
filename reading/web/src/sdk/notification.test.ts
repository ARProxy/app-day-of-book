import { describe, expect, it } from 'vitest';
import {
  notificationMessages,
  requestNotificationAgreement,
  type AgreementResultType,
  type NotificationDeps,
} from './notification';

function fakeDeps(
  outcome: { type: AgreementResultType } | { error: unknown },
  overrides: Partial<NotificationDeps> = {},
): NotificationDeps & { calls: number; cleanedUp: boolean } {
  const state = { calls: 0, cleanedUp: false };
  return {
    ...state,
    requestAgreement: ({ onEvent, onError }) => {
      state.calls += 1;
      queueMicrotask(() => ('type' in outcome ? onEvent(outcome) : onError(outcome.error)));
      return () => {
        state.cleanedUp = true;
      };
    },
    isSupported: () => true,
    ...overrides,
    get calls() {
      return state.calls;
    },
    get cleanedUp() {
      return state.cleanedUp;
    },
  };
}

describe('알림 동의 어댑터', () => {
  it('새로 동의하면 agreed(reagreed) 이고 cleanup 을 부른다', async () => {
    const deps = fakeDeps({ type: 'newAgreement' });
    const result = await requestNotificationAgreement('sentence-diary-daily', deps);
    expect(result).toEqual({ status: 'agreed', reagreed: true });
    expect(deps.cleanedUp).toBe(true);
  });

  it('다시 켤 때도 동의 창을 다시 요청한다. 토스가 alreadyAgreed 를 주면 창 없이 켠 것으로 본다', async () => {
    const deps = fakeDeps({ type: 'alreadyAgreed' });
    const first = await requestNotificationAgreement('sentence-diary-daily', deps);
    const second = await requestNotificationAgreement('sentence-diary-daily', deps);
    expect(deps.calls).toBe(2);
    expect(first).toEqual({ status: 'agreed', reagreed: false });
    expect(second).toEqual({ status: 'agreed', reagreed: false });
  });

  it('거절은 rejected', async () => {
    const result = await requestNotificationAgreement('x', fakeDeps({ type: 'agreementRejected' }));
    expect(result.status).toBe('rejected');
  });

  it('TERMS_DISAGREED_MEMBER 는 설정 경로 안내 문구를 돌려준다', async () => {
    const result = await requestNotificationAgreement(
      'x',
      fakeDeps({ error: { code: 'TERMS_DISAGREED_MEMBER' } }),
    );
    expect(result.status).toBe('termsRequired');
    if (result.status !== 'termsRequired') return;
    expect(result.message).toBe(notificationMessages.termsRequired);
    expect(result.message).toContain('약관 및 개인정보 처리 동의');
  });

  it('구버전·미지원은 unavailable, 그 밖의 에러는 failed', async () => {
    expect(
      (await requestNotificationAgreement('x', fakeDeps({ error: { code: 'UNSUPPORTED_APP_VERSION' } })))
        .status,
    ).toBe('unavailable');
    expect(
      (
        await requestNotificationAgreement(
          'x',
          fakeDeps({ type: 'newAgreement' }, { isSupported: () => false }),
        )
      ).status,
    ).toBe('unavailable');
    expect(
      (
        await requestNotificationAgreement(
          'x',
          fakeDeps({ error: { code: 'NOTIFICATION_AGREEMENT_FAILED' } }),
        )
      ).status,
    ).toBe('failed');
  });

  it('템플릿 코드가 비어 있으면 SDK 를 부르지 않고 failed', async () => {
    const deps = fakeDeps({ type: 'newAgreement' });
    expect((await requestNotificationAgreement('', deps)).status).toBe('failed');
    expect(deps.calls).toBe(0);
  });
});
