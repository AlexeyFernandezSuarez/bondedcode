/// <reference types="vite/client" />

/**
 * Build-time environment contract.
 *
 * These values are optional: the dashboard reads campaigns from
 * `campaigns.json` and status through the demo API when available. A provider
 * key supplied by whoever runs the frontend (see `.env.example`) enables the
 * read-only chain path and the CIP-30 wallet actions. Never commit a real key.
 */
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
