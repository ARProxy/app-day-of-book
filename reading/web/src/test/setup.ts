import '@testing-library/jest-dom/vitest';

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
