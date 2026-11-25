// 가짜 데이터로 돌 때(브라우저 시연·테스트) 쓰는 알림 동의 창 대역. 토스 앱 밖에서는 SDK 가 없어 동의 창을 띄울 수 없으므로
// 설정(D4)의 알림 켜기가 막다른 곳이 되지 않게 바로 "동의함"으로 답한다. 실제 서버 모드에서는 쓰지 않는다 (src/sdk/notification.ts 가 SDK 를 부른다).
import type { AgreementResultType, NotificationDeps } from '../sdk/notification';

/** 테스트에서 거절·오류를 흉내 낼 때 바꾼다 */
export const fakeAgreement: { result: AgreementResultType; errorCode: string | null } = {
  result: 'newAgreement',
  errorCode: null,
};

export const fakeNotificationDeps: NotificationDeps = {
  isSupported: () => true,
  requestAgreement: ({ onEvent, onError }) => {
    const timer = setTimeout(() => {
      if (fakeAgreement.errorCode) onError({ code: fakeAgreement.errorCode });
      else onEvent({ type: fakeAgreement.result });
    }, 0);
    return () => clearTimeout(timer);
  },
};
