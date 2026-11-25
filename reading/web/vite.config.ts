/// <reference types="vitest/config" />
import aitDevtools from '@apps-in-toss/devtools/unplugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // 로컬 브라우저 오른쪽 아래 `AIT` 버튼 (SDK 3.x 문서가 권하는 devtools 플러그인)
    aitDevtools.vite(),
    react(),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
