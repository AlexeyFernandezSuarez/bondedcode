import { BlockfrostProvider, MeshWallet, type NetworkInput, YaciProvider } from "@meshsdk/core";
import { GiftCardContract } from "./contract.js";
import { ProtocolSettings, type SettingsDeployment } from "./settings.js";
declare const NETWORK_IDS: {
    readonly preview: 0;
    readonly preprod: 0;
    readonly mainnet: 1;
};
export type Network = keyof typeof NETWORK_IDS;
export type ChainProvider = BlockfrostProvider | YaciProvider;
export type ProviderConfig = {
    kind: "yaci";
    url: string;
    adminUrl?: string;
} | {
    kind: "blockfrost";
    url: string;
};
export type GiftCardEnv = {
    network: Network;
    networkId: 0 | 1;
    provider: ProviderConfig;
    mnemonic: string[];
};
export type EnvResult = {
    ok: true;
    env: GiftCardEnv;
} | {
    ok: false;
    missing: string[];
};
/**
 * Load configuration from the environment. Reads the given dotenv files (the
 * shared `../.env` for CARDANO_NETWORK + the infrastructure connection details,
 * and the gitignored `.env.local` for secrets) without overriding anything
 * already set in `process.env`.
 *
 * Connecting to a local devnet (INDEXER_URL set): requires MNEMONIC.
 * Connecting to Demeter (INDEXER_URL absent): requires DEMETER_API_KEY and
 * MNEMONIC. CARDANO_NETWORK is optional (preview | preprod | mainnet;
 * default preview).
 */
export declare function loadEnv(envFiles?: string[]): EnvResult;
/** Construct the chain provider described by the resolved environment. */
export declare function createProvider(config: ProviderConfig): ChainProvider;
/**
 * The network to build for. A public network is known by name. A local
 * devnet is described as a `customNetwork` with its own slot clock (it
 * restarts with a new genesis): its slot length and epoch length from the
 * indexer's `/genesis` when it serves one (else 1 s slots), and its start from
 * the latest block's time and slot.
 */
export declare function resolveNetwork(env: GiftCardEnv, provider: ChainProvider): Promise<NetworkInput>;
/**
 * Where the Settings deployment is persisted. It names public chain data (a
 * seed UTxO and a key hash), so committing it is safe; it is per network, and
 * a reset devnet needs a fresh `just settings-init`.
 */
export declare const DEPLOYMENT_FILE = "settings.json";
export declare function loadDeployment(path?: string): SettingsDeployment | null;
export declare function saveDeployment(deployment: SettingsDeployment, path?: string): void;
/**
 * Wire up a provider (Yaci devnet or Demeter, per the environment) and a
 * mnemonic-backed MeshWallet. The wallet is initialized and ready to use.
 */
export declare function createWalletFromEnv(env: GiftCardEnv): Promise<{
    wallet: MeshWallet;
    provider: ChainProvider;
}>;
/**
 * A fresh 24-word mnemonic for a throwaway test wallet (demo credentials).
 * These words are never persisted or logged; the caller keeps them in memory.
 */
export declare function brewMnemonic(): string[];
/**
 * A mnemonic-backed wallet against an **existing** provider. `accountIndex`
 * derives a different account from the same words, which lets a server hold a
 * pool of demo credentials without storing extra secrets.
 */
export declare function createWalletFromMnemonic(words: string[], provider: ChainProvider, networkId: 0 | 1, accountIndex?: number): Promise<MeshWallet>;
/**
 * Fund one or more addresses from `wallet` in a single transaction. Used by the
 * demo server to give each browser session a spendable preprod credential.
 */
export declare function fundOutputs(options: {
    wallet: MeshWallet;
    provider: ChainProvider;
    outputs: {
        address: string;
        assets: {
            unit: string;
            quantity: string;
        }[];
    }[];
}): Promise<string>;
/**
 * Wire up the provider, the wallet, the Settings instance in `deployment`, and
 * a GiftCardContract gated by it. Backend convenience; a frontend constructs
 * ProtocolSettings / GiftCardContract directly with its own wallet.
 */
export declare function createGiftCardContractFromEnv(options: {
    env: GiftCardEnv;
    deployment: SettingsDeployment;
}): Promise<{
    contract: GiftCardContract;
    settings: ProtocolSettings;
    wallet: MeshWallet;
    provider: ChainProvider;
}>;
/**
 * Wait until a submitted tx is on chain (its outputs are queryable). Indexers
 * return 404 for a not-yet-included tx, so errors are retried. With `address`,
 * also wait until that address lists the tx's outputs: a public indexer can
 * serve a tx before its address index catches up, and the next command would
 * see a stale wallet.
 */
export declare function waitForTx(provider: ChainProvider, txHash: string, address?: string, timeoutMs?: number): Promise<void>;
/**
 * Wait until the chain (its latest block) reaches `time` (POSIX ms), so a
 * validity range starting there is accepted.
 */
export declare function waitUntil(provider: ChainProvider, time: number, timeoutMs?: number): Promise<void>;
/**
 * On a local Yaci devnet, fund an address from the built-in faucet so a fresh
 * wallet has something to spend. No-op on Demeter (use a pre-funded wallet
 * there). Requires YACI_ADMIN_URL to have been published to ../.env by the
 * devnet's `just dev`.
 *
 * `ada` is the amount in **ADA** (Yaci's topup unit), not lovelace.
 */
export declare function topupOnDevnet(provider: ChainProvider, address: string, ada: string): Promise<boolean>;
export {};
//# sourceMappingURL=node.d.ts.map