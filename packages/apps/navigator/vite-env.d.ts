/// <reference types="vite/client" />

interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  readonly VITE_TILE_ROOT_URL: string;
  readonly VITE_PIXEL_ROOT_URL: string;
  readonly VITE_WS_URL: string;
  /** The port of a secure proxy for this page and its server, if any. */
  readonly VITE_HTTPS_PORT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '@fontsource/inter' {}
