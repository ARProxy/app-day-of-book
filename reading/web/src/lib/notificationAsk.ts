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

/**
 * "물어본 적 있음"을 지워 아직 묻지 않은 상태로 되돌린다.
 * 운영에서는 D4 "내 문장 모두 지우기"(탈퇴 = 새 사용자, `useDeleteMeMutation.onSuccess`)가 부른다 — 새 사용자가 A4 에서 다시 묻기 전까지
 * 홈 찜하기 안내가 보이지 않게 한다. 테스트도 각 케이스 앞에서 기기 상태를 비울 때 쓴다 (D-I23).
 */
export function clearNotificationAsked(): void {
  storage()?.removeItem(KEY);
}
