// 화면 주소. 딥링크 `intoss://{appName}/today?quoteId=` 가 `/today` 로 들어오는지는 토스 앱 QR 테스트로 확인한다 (frontend-stack.md S5).
import type { InputType, QuoteSummary } from '../api/types';

export const routes = {
  home: '/',
  today: '/today', // C1 오늘의 문장
  reflect: '/today/reflect', // C2 곱씹기 질문
  timeline: '/today/timeline', // C3 N주 전의 나
  done: '/today/done', // C4 오늘 끝
  capture: '/capture', // B1 입력 방법 고르기
  capturePhoto: '/capture/photo', // B2 사진·스크린샷 (준비 중 안내)
  captureWrite: '/capture/write', // B3m 직접 쓰기
  captureBook: '/capture/book', // B4 책 붙이기 (여기서 저장)
  captureDone: '/capture/done', // B5 저장 완료
  books: '/books', // D3 책별로 보기
  bookQuotes: (bookId: number | null) => `/books/${bookId ?? 'none'}`, // D3 → 책 한 권의 문장 목록 (시안에 없음, 12절·13절)
  settings: '/settings', // D4 설정
  settingsTime: '/settings/time', // D4 → 돌아올 시각 바꾸기 (시안 A4 의 시각 선택 부분)
  quote: (id: number) => `/quotes/${id}`, // D2 문장 일기
  welcome: '/welcome', // A1 첫 화면 (저장한 문장이 없는 첫 사용자를 홈이 여기로 보낸다)
  welcomeReflect: '/welcome/reflect', // A2 곱씹기 체험
  welcomeSave: '/welcome/save', // A3 내 문장 첫 저장 권하기
  welcomeTime: '/welcome/time', // A4 돌아올 시각 정하기 (A5 동의 창은 토스가 띄운다)
} as const;

/** B1 로 들어올 때 뒤로 ‹ 가 돌아갈 곳. 없으면 홈 (시안 B1 의 뒤로는 D1, A3 에서 왔으면 A3) */
export interface CaptureMethodState {
  from: string;
}

/** D2 로 들어올 때 뒤로 ‹ 가 돌아갈 곳. 없으면 홈 (시안 D2 의 뒤로는 D1) */
export interface QuoteScreenState {
  from: string;
}

/** C2 → C3 로 넘기는 결과 (react-router location.state). 새로 고침 등으로 비어 있으면 홈으로 보낸다 */
export interface TimelineState {
  quoteId: number;
  /** 오늘 남긴 생각. 건너뛰었으면 null */
  todayBody: string | null;
  nextReviewAt: string;
}

/** C3(또는 C2) → C4 */
export type DoneState = { kind: 'quote'; nextReviewAt: string } | { kind: 'starter' };

/** B1 → B2: 어느 방법을 눌렀는지 (안내 문구만 다르다) */
export interface CapturePhotoState {
  source: 'camera' | 'album';
}

/** B3m 로 돌아올 때 적던 문장을 유지한다 (B4 뒤로 ‹) */
export interface CaptureWriteState {
  text: string;
}

/** B3m → B4: 저장할 문장 */
export interface CaptureDraft {
  text: string;
  inputType: InputType;
}

/** B4 → B5: 저장된 글귀 */
export interface CaptureDoneState {
  quote: QuoteSummary;
}
