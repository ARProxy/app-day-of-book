import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// 실패할 때 RTL 이 찍는 DOM 덤프를 줄인다. TDS AIT Provider 의 DevTools 패널이 수천 줄이라 기본값(7000자)으로는 오류 문장이 묻힌다 (D-I5d1).
// (tsconfig.app.json 에 node 타입이 없어 globalThis 로 읽는다)
const nodeProcess = (globalThis as { process?: { env: Record<string, string | undefined> } }).process;
if (nodeProcess) nodeProcess.env.DEBUG_PRINT_LIMIT ??= '1500';

// vitest 는 globals 를 켜지 않아 RTL 의 자동 cleanup 이 걸리지 않는다. 테스트마다 DOM 을 비운다.
afterEach(() => {
  cleanup();
});

// jsdom 에는 matchMedia 가 없고 TDS Mobile 이 마운트 시점에 부른다 (다크 모드·접근성 감지). 밝은 테마로 고정한 가짜를 둔다.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

// TDSMobileAITProvider 가 마운트 때 SDK 의 getSafeAreaInsets 를 부르는데, 이 함수는 토스 앱이 주입하는
// `window.__appsInTossConstants.safeAreaInsets` 를 읽는다 (SDK 3.11.0 dist/index.js getConstant). 토스 앱 밖(jsdom)에는 없어
// console.error 가 찍혔다 (D-I5a 리뷰 권고 b). 여백 0 인 가짜 상수를 넣어 둔다.
declare global {
  interface Window {
    __appsInTossConstants?: Record<string, unknown>;
  }
}
if (typeof window !== 'undefined' && !window.__appsInTossConstants) {
  window.__appsInTossConstants = { safeAreaInsets: { top: 0, bottom: 0, left: 0, right: 0 } };
}
