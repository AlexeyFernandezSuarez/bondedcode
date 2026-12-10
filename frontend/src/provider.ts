// Provider selection for preprod. Order:
//   1. local Yaci devnet (VITE_INDEXER_URL)
//   2. Demeter Blockfrost-compatible URL (testnet, key embedded in host)
//   3. official Blockfrost project id (external key; required by the rules)
//   4. Demeter UTxO RPC (URL + dmtr-api-key header)
//   5. Koios with token
//
// Only testnet keys belong in a frontend. Never ship a mainnet key.
import {
  BlockfrostProvider,
  KoiosProvider,
  U5CProvider,
  YaciProvider,
  type IFetcher,
  type IEvaluator,
  type IListener,
  type ISubmitter,
} from "@meshsdk/core";

export type Provider = IFetcher & ISubmitter & IEvaluator & IListener;

export type NetworkName = "preprod" | "preview" | "mainnet" | "devnet";

export function createProvider(): { provider: Provider; network: NetworkName; label: string } {
  const env = import.meta.env;

  if (env.VITE_INDEXER_URL) {
    return {
      provider: new YaciProvider(env.VITE_INDEXER_URL),
      network: "devnet",
      label: "Yaci devnet",
    };
  }

  if (env.VITE_DEMETER_BLOCKFROST_URL) {
    return {
      provider: new BlockfrostProvider(env.VITE_DEMETER_BLOCKFROST_URL),
      network: "preprod",
      label: "Demeter Blockfrost (preprod)",
    };
  }

  if (env.VITE_BLOCKFROST_PROJECT_ID) {
    return {
      provider: new BlockfrostProvider(env.VITE_BLOCKFROST_PROJECT_ID),
      network: "preprod",
      label: "Blockfrost (preprod)",
    };
  }

  if (env.VITE_UTXORPC_URL && env.VITE_UTXORPC_KEY) {
    return {
      provider: new U5CProvider({
        url: env.VITE_UTXORPC_URL,
        headers: { "dmtr-api-key": env.VITE_UTXORPC_KEY },
      }),
      network: "preprod",
      label: "Demeter UTxO RPC (preprod)",
    };
  }

  if (env.VITE_KOIOS_TOKEN) {
    return {
      provider: new KoiosProvider("preprod", env.VITE_KOIOS_TOKEN),
      network: "preprod",
      label: "Koios (preprod)",
    };
  }

  throw new Error(
    "Configurá un provider en .env.local: VITE_BLOCKFROST_PROJECT_ID, VITE_DEMETER_BLOCKFROST_URL o VITE_INDEXER_URL.",
  );
}

export type ProviderSetup = {
  provider: Provider;
  network: NetworkName;
  label: string;
};

/**
 * `createProvider` throws when no key is configured. The hosted demo does not
 * need a browser-side provider (it reads `/api/status`), so the app must still
 * render without one instead of crashing on boot.
 */
export function tryCreateProvider(): ProviderSetup | null {
  try {
    return createProvider();
  } catch {
    return null;
  }
}
