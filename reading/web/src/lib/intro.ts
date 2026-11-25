// 첫 사용 흐름(시안 A1~A4)의 진행 상태를 기기에 남긴다.
// 서버에는 "첫 저장"(users.onboarded_at)만 있어 "첫 화면을 다 봤는가"를 알 수 없다 (backend-design.md 5절 구현 메모).
// - 끝냈음(localStorage): A4 에서 "받을게요"(동의 뒤) 또는 "괜찮아요"를 누르면 남긴다. 홈은 저장한 문장이 없고 이 표시도 없을 때만 A1 로 보낸다.
//   D4 "내 문장 모두 지우기"(= 탈퇴, 새 사용자)에서 지운다.
// - 첫 저장 중(sessionStorage): A3 에서 저장 방법을 고르면 남기고, B5 "완료"가 이것을 보고 홈 대신 A4 로 간다 (흐름도 "B5 → 처음이면 A4").
//   홈에 들어오거나 A4 를 끝내면 지운다.

const FINISHED_KEY = 'sentence-diary.intro-finished';
const SAVING_KEY = 'sentence-diary.intro-saving';

function local(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function session(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function hasFinishedIntro(): boolean {
  return local()?.getItem(FINISHED_KEY) === '1';
}

export function markIntroFinished(): void {
  local()?.setItem(FINISHED_KEY, '1');
  session()?.removeItem(SAVING_KEY);
}

/** 탈퇴·테스트용: 새 사용자처럼 되돌린다 */
export function clearIntro(): void {
  local()?.removeItem(FINISHED_KEY);
  session()?.removeItem(SAVING_KEY);
}

export function startIntroSave(): void {
  session()?.setItem(SAVING_KEY, '1');
}

export function isIntroSaveInProgress(): boolean {
  return session()?.getItem(SAVING_KEY) === '1';
}

export function endIntroSave(): void {
  session()?.removeItem(SAVING_KEY);
}
