import { defineConfig } from '@apps-in-toss/web-framework/config';

// appName은 콘솔에 등록한 이름과 같아야 업로드가 된다 (WebView 튜토리얼, 2026-11-25 확인).
// 콘솔 등록 전이므로 임시 이름이다. 대표가 콘솔에서 이름을 정하면 여기만 바꾼다 (frontend-stack.md 8.4 D2).
export default defineConfig({
  appName: 'sentence-diary',
  permissions: [
    { name: 'camera', access: 'access' }, // B1 사진 → 서버 OCR
    { name: 'photos', access: 'read' }, // B1 전자책 스크린샷
  ],
  webView: {},
  webBundleDir: 'dist',
});
