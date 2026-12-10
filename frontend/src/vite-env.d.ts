/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_INDEXER_URL?: string;
  readonly VITE_DEMETER_BLOCKFROST_URL?: string;
  readonly VITE_BLOCKFROST_PROJECT_ID?: string;
  readonly VITE_UTXORPC_URL?: string;
  readonly VITE_UTXORPC_KEY?: string;
  readonly VITE_KOIOS_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
