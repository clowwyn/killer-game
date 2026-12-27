/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __COMMIT_HASH__: string;
declare const __COMMIT_NAME__: string;

interface ImportMetaEnv {
  readonly VITE_PARTY_WS_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
