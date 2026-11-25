/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 서버 주소. 비어 있으면 가짜 데이터를 쓴다 */
  readonly VITE_API_BASE_URL: string;
  /** 'fake' | 'server' | '' */
  readonly VITE_API_MODE: string;
  readonly VITE_AD_GROUP_ID: string;
  readonly VITE_NOTIFICATION_TEMPLATE_CODE: string;
}
