// "알림 동의를 물어본 적이 있는가"를 기기에 남긴다 (D-I5a 리뷰 권고 d).
// 서버 `GET /api/home`의 notification 은 {notifyTime, notifyAgreed} 뿐이라 "아직 묻지 않음"과 "거절함"을 가르지 못한다.
// 거절은 동의 창을 띄운 미니앱이 그 순간 아는 사실이므로(backend-design.md 3.1절: 서버는 enabled 로만 받는다) 여기서 기억한다.
// A4·D4(D-I5d)가 동의 창 결과를 받은 직후 `markNotificationAsked()` 를 부른다.

const KEY = 'sentence-diary.notification-asked';

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function hasAskedNotification(): boolean {
  return storage()?.getItem(KEY) === '1';
}

export function markNotificationAsked(): void {
  storage()?.setItem(KEY, '1');
}

/** 테스트용 */
export function clearNotificationAsked(): void {
  storage()?.removeItem(KEY);
}
