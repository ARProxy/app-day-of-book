// 화면 주소. 딥링크 `intoss://{appName}/today?quoteId=` 가 `/today` 로 들어오는지는 토스 앱 QR 테스트로 확인한다 (frontend-stack.md S5).
import type { CaptureResponse, InputType, QuoteSummary } from '../api/types';

export const routes = {
  home: '/',
  today: '/today', // C1 오늘의 문장
  reflect: '/today/reflect', // C2 곱씹기 질문
  timeline: '/today/timeline', // C3 N주 전의 나
  done: '/today/done', // C4 오늘 끝
  capture: '/capture', // B1 입력 방법 고르기
  capturePhoto: '/capture/photo', // B2 사진·스크린샷 → 글자 추출 (POST /api/captures)
  captureSelect: '/capture/select', // B3 문장 고르기 (글자 추출 결과에서 남길 조각을 누른다)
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

/**
 * B2 → B3: 글자 추출 결과. React 상태(location.state)에만 두고 localStorage 등에 쓰지 않는다 (frontend-stack.md 3절 제약 5).
 * `picked` 는 B4 에서 뒤로 ‹ 로 돌아올 때 고른 조각을 유지하기 위한 것(조각 번호). 없으면 표시된 구간이 골라진다
 */
export interface CaptureSelectState {
  capture: CaptureResponse;
  inputType: Extract<InputType, 'PHOTO' | 'SCREENSHOT'>;
  picked?: number[];
}

/**
 * B3m 에 채워 둘 문장. B4 뒤로 ‹ 로 돌아올 때 적던 문장을 유지하고, B3 "글자 고치기"는 고른 글을 채워 연다.
 * `inputType` 은 B3 에서 왔을 때 PHOTO/SCREENSHOT — B3m 에서 고쳐 저장해도 사진 입력으로 남긴다(design/decisions.md D-E8). 없으면 MANUAL
 */
export interface CaptureWriteState {
  text: string;
  inputType?: InputType;
}

/** B3·B3m → B4: 저장할 문장. `select` 가 있으면 B3(문장 고르기)에서 왔고 B4 의 뒤로 ‹ 는 그 상태로 B3 에 돌아간다 */
export interface CaptureDraft {
  text: string;
  inputType: InputType;
  select?: CaptureSelectState;
}

/** B4 → B5: 저장된 글귀 */
export interface CaptureDoneState {
  quote: QuoteSummary;
}
