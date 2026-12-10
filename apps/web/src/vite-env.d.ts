/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_VERSION?: string;
  readonly VITE_GIT_SHA?: string;
  readonly VITE_SERVER_URL?: string;
  readonly VITE_ENABLE_LIVE?: string;
}
