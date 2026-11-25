// 알림 동의 어댑터. 화면은 SDK 패키지를 직접 import 하지 않고 이 파일만 쓴다 (frontend-stack.md 5절 SDK 어댑터 원칙).
//
// 근거 (https://developers-apps-in-toss.toss.im/documentation/common/growth/smart-message , 2026-11-25 확인):
// - 결과 `newAgreement` / `alreadyAgreed`("이미 동의된 상태로, 추가 동의 없이 결과가 반환된 경우") / `agreementRejected`
// - 에러 `UNSUPPORTED_APP_VERSION`, `NOTIFICATION_AGREEMENT_FAILED`(템플릿 코드 오류), `TERMS_DISAGREED_MEMBER`("사용자가 동의를 거부한 경우")
// - `TERMS_DISAGREED_MEMBER` 복구 경로: "설정 > 약관 및 개인정보 처리 동의 > 사용자 최적화 제품 동의 설정이 필요해요"
// - 알림 끄고 켜기: "토스 앱 → 전체 탭 → 설정 버튼 → 알림 → 서비스별 알림에서 알림 수신 여부를 직접 제어할 수 있어요"
// - SDK 3.11.0 타입 정의에서 최상위 `requestNotificationAgreement`는 @deprecated 이고 `Notification.requestAgreement`를 쓰라고 안내한다.
//
// 알림을 끈 뒤 다시 켤 때(D4): 서버는 `notify_agreed_at`을 새로 적어야 하므로(backend-design.md 3.1절) 이 어댑터는
// **항상** 동의 창을 다시 요청한다. 단 토스가 `alreadyAgreed`를 돌려주면 창이 다시 뜨지 않았다는 뜻이고,
// 그 경우 재동의 없이 켠 것으로 처리한다. 실제로 창이 다시 뜨는지는 토스 앱 실측으로만 확인할 수 있다 (확인 못함).

export type AgreementResultType = 'newAgreement' | 'alreadyAgreed' | 'agreementRejected';

export type AgreementOutcome =
  /** 동의함. `reagreed`가 false 면 토스가 창을 띄우지 않고 기존 동의를 그대로 돌려준 것(alreadyAgreed) */
  | { status: 'agreed'; reagreed: boolean }
  /** 동의 창에서 거절 → D1 홈의 찜하기 안내 */
  | { status: 'rejected'; message: string }
  /** 토스 앱 약관 동의가 꺼져 있어 설정에서 먼저 켜야 한다 (TERMS_DISAGREED_MEMBER) */
  | { status: 'termsRequired'; message: string }
  /** 토스 앱 밖이거나 구버전 → 알림 없이 진행 */
  | { status: 'unavailable'; message: string }
  /** 템플릿 코드 오류 등 개발 문제. 사용자에게는 "잠시 후 다시"만 */
  | { status: 'failed'; message: string };

/** 사용자에게 보이는 문구. 설정 경로는 공식 문서 문장을 그대로 따른다 */
export const notificationMessages = {
  rejected: '알림 없이도 쓸 수 있어요. 홈의 찜하기 안내를 참고해 주세요.',
  termsRequired:
    '토스 앱의 알림 동의가 꺼져 있어요. 토스 앱 → 전체 탭 → 설정 → 약관 및 개인정보 처리 동의 → 사용자 최적화 제품 동의를 켠 뒤 다시 시도해 주세요.',
  systemOff:
    '알림을 받으려면 토스 앱 → 전체 탭 → 설정 → 알림 → 서비스별 알림에서 문장일기 알림이 켜져 있어야 해요.',
  unavailable: '이 토스 앱 버전에서는 알림을 켤 수 없어요. 알림 없이 이어서 쓸 수 있어요.',
  failed: '알림 설정을 잠시 처리할 수 없어요. 잠시 후 다시 시도해 주세요.',
} as const;

/** SDK 를 바꿔 끼울 수 있게 함수만 받는다. 테스트는 가짜를 넣는다 */
export interface NotificationDeps {
  requestAgreement: (params: {
    options: { templateCode: string };
    onEvent: (result: { type: AgreementResultType }) => void;
    onError: (error: unknown) => void;
  }) => () => void;
  isSupported: () => boolean;
}

function errorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

async function loadSdkDeps(): Promise<NotificationDeps> {
  const sdk = await import('@apps-in-toss/web-framework');
  const fn = sdk.Notification.requestAgreement;
  return {
    requestAgreement: (params) => fn(params),
    isSupported: () => (typeof fn.isSupported === 'function' ? fn.isSupported() : true),
  };
}

/**
 * 알림 동의 창을 띄우고 결과를 돌려준다. 예외가 아니라 `status` 로 돌려줘 화면이 대안을 고르게 한다.
 * 호출 전에 화면이 동의문 요지("정한 시각에 내 글귀 1개")를 먼저 보여 준다 (frontend-stack.md 2절).
 */
export async function requestNotificationAgreement(
  templateCode: string,
  deps?: NotificationDeps,
): Promise<AgreementOutcome> {
  if (!templateCode) {
    return { status: 'failed', message: notificationMessages.failed };
  }

  let resolved: NotificationDeps;
  try {
    resolved = deps ?? (await loadSdkDeps());
  } catch {
    return { status: 'unavailable', message: notificationMessages.unavailable };
  }

  if (!resolved.isSupported()) {
    return { status: 'unavailable', message: notificationMessages.unavailable };
  }

  return new Promise<AgreementOutcome>((resolve) => {
    let cleanup: (() => void) | null = null;
    const finish = (outcome: AgreementOutcome) => {
      cleanup?.();
      resolve(outcome);
    };
    try {
      cleanup = resolved.requestAgreement({
        options: { templateCode },
        onEvent: ({ type }) => {
          if (type === 'newAgreement') finish({ status: 'agreed', reagreed: true });
          else if (type === 'alreadyAgreed') finish({ status: 'agreed', reagreed: false });
          else finish({ status: 'rejected', message: notificationMessages.rejected });
        },
        onError: (error) => {
          const code = errorCode(error);
          if (code === 'TERMS_DISAGREED_MEMBER') {
            finish({ status: 'termsRequired', message: notificationMessages.termsRequired });
          } else if (code === 'UNSUPPORTED_APP_VERSION') {
            finish({ status: 'unavailable', message: notificationMessages.unavailable });
          } else {
            finish({ status: 'failed', message: notificationMessages.failed });
          }
        },
      });
    } catch {
      finish({ status: 'failed', message: notificationMessages.failed });
    }
  });
}
