/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_HOST?: string;
  readonly VITE_INFERENCE_URL?: string;
  readonly VITE_AUTH_LOGIN_URL?: string;
  readonly VITE_AUTH_BASE_URL?: string;
  readonly VITE_ADMIN_API_URL?: string;
  readonly VITE_AUTH_ADMIN_URL?: string;
  readonly VITE_PROXY_ADMIN_URL?: string;
  readonly VITE_PORTAL_DATA_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
