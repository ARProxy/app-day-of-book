// 화면 주소. 딥링크 `intoss://{appName}/today?quoteId=` 가 `/today` 로 들어오는지는 토스 앱 QR 테스트로 확인한다 (frontend-stack.md S5).
export const routes = {
  home: '/',
  today: '/today', // C1 오늘의 문장
  reflect: '/today/reflect', // C2 곱씹기 질문
  timeline: '/today/timeline', // C3 N주 전의 나
  done: '/today/done', // C4 오늘 끝
  capture: '/capture', // B1 문장 저장 (D-I5c)
  books: '/books', // D3 책별로 보기 (D-I5d)
  settings: '/settings', // D4 설정 (D-I5d)
  quote: (id: number) => `/quotes/${id}`, // D2 문장 일기 (D-I5d)
} as const;

/** C2 → C3 로 넘기는 결과 (react-router location.state). 새로 고침 등으로 비어 있으면 홈으로 보낸다 */
export interface TimelineState {
  quoteId: number;
  /** 오늘 남긴 생각. 건너뛰었으면 null */
  todayBody: string | null;
  nextReviewAt: string;
}

/** C3(또는 C2) → C4 */
export type DoneState = { kind: 'quote'; nextReviewAt: string } | { kind: 'starter' };
