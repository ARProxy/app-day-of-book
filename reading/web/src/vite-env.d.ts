/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 서버 주소. 비어 있으면 가짜 데이터를 쓴다 */
  readonly VITE_API_BASE_URL: string;
  /** 'fake' | 'server' | '' */
  readonly VITE_API_MODE: string;
  /** 세션 인증 코드 출처 'sdk' | 'fake' | '' (src/api/config.ts) */
  readonly VITE_AUTH_CODE_SOURCE: string;
  readonly VITE_AD_GROUP_ID: string;
  readonly VITE_NOTIFICATION_TEMPLATE_CODE: string;
}
