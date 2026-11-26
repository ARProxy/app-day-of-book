// 알림 동의 창을 띄우는 공통 절차 (A4·D4·시각 바꾸기). SDK 어댑터(src/sdk/notification.ts)에 템플릿 코드와 의존성을 넣고,
// 결과를 받은 직후 "물어본 적 있음"을 기기에 남긴다 (lib/notificationAsk.ts → 홈의 찜하기 안내 조건).
// 가짜 데이터 모드(서버 없음)에서는 토스 앱 밖이라 동의 창을 띄울 수 없어 가짜 동의 창(src/fake/fakeNotification.ts)을 쓴다.
import { resolveApiMode } from '../api/config';
import { fakeNotificationDeps } from '../fake/fakeNotification';
import { markNotificationAsked } from './notificationAsk';
import { requestNotificationAgreement, type AgreementOutcome } from '../sdk/notification';

/** 알림을 처음 켤 때의 기본 시각 (시안 A4 첫 칩 "출근길 · 7:30") */
export const DEFAULT_NOTIFY_TIME = '07:30';

export async function askNotificationAgreement(): Promise<AgreementOutcome> {
  const templateCode = import.meta.env.VITE_NOTIFICATION_TEMPLATE_CODE;
  const fake = resolveApiMode() === 'fake';
  const outcome = await requestNotificationAgreement(
    fake ? templateCode || 'fake-template' : templateCode,
    fake ? fakeNotificationDeps : undefined,
  );
  if (outcome.status === 'agreed' || outcome.status === 'rejected' || outcome.status === 'termsRequired') {
    markNotificationAsked();
  }
  return outcome;
}
