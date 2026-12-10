import { BuiltTx, IFetcher, ISubmitter, NetworkInput, TxWallet, UTxO } from "@meshsdk/core";
import { bundledBlueprint } from "./blueprint.generated.js";
/** Plutus language version the on-chain validators are compiled to. */
export declare const LANGUAGE_VERSION: "V3";
/**
 * Shape of the CIP-57 blueprint produced by the on-chain `aiken build`. Only
 * the fields this library reads are named; the index signatures tolerate the
 * many other fields a real plutus.json carries (preamble, redeemer, datum, …).
 */
export type Blueprint = {
    validators: {
        title: string;
        compiledCode: string;
        [key: string]: unknown;
    }[];
    [key: string]: unknown;
};
/** The two compiled validators the GiftCard flow needs. */
export type GiftCardValidators = {
    /** Compiled code of the `gift_card` minting policy. */
    giftCard: string;
    /** Compiled code of the `redeem` spending validator. */
    redeem: string;
};
/** A reference to the seed UTxO that parameterises a gift card. */
export type SeedUtxo = {
    txHash: string;
    outputIndex: number;
};
/**
 * The Settings instance the gift cards are gated by: the settings NFT
 * (policy id + hex token name) and the address of the UTxO holding it. See
 * `settingsRefFor` in ./settings.ts.
 */
export type SettingsRef = {
    policyId: string;
    tokenName: string;
    address: string;
};
/**
 * The parameterised scripts and derived identifiers for a single gift card.
 * Useful on a frontend to display the policy id / script address without
 * building a transaction.
 */
export type GiftCardScripts = {
    giftCardScript: string;
    policyId: string;
    redeemScript: string;
    redeemAddress: string;
    /** The full asset unit (policy id + hex token name) of the gift-card token. */
    unit: string;
};
export declare function findValidator(blueprint: Blueprint, suffix: string): string;
/** Pull the gift_card (mint) and redeem (spend) validators out of a blueprint. */
export declare function getGiftCardValidators(blueprint: Blueprint): GiftCardValidators;
/** The blueprint inlined at build time, or null if none was bundled. */
export { bundledBlueprint };
/** Whether a blueprint was bundled into this build. */
export declare function hasBundledBlueprint(): boolean;
/**
 * The GiftCard validators bundled at build time. Throws if none was bundled —
 * build the on-chain component and run the off-chain `just build`.
 */
export declare function getBundledValidators(): GiftCardValidators;
/**
 * Where the contracts read the chain and send transactions. Every Mesh
 * provider (BlockfrostProvider, YaciProvider, ...) is both. Give a MeshWallet
 * the same provider object: its UTxO reads are cached for 10 s, and a submit
 * clears that cache.
 */
export type GiftCardProvider = IFetcher & ISubmitter;
/** The UTxO holding the settings NFT, or undefined if it isn't on chain. */
export declare function findSettingsUtxo(fetcher: IFetcher, settings: SettingsRef): Promise<UTxO | undefined>;
/**
 * The lovelace and assets to lock in a gift card, by unit (policy id + hex
 * asset name); amounts are bigint, e.g. `{ lovelace: 5_000_000n }`.
 */
export type GiftValue = {
    lovelace?: bigint;
} & Record<string, bigint>;
export type GiftCardContractInput = {
    /** Reads chain state (UTxOs, protocol parameters, cost models) and submits. */
    provider: GiftCardProvider;
    /**
     * The network transactions are built for: "preview", "preprod", "mainnet",
     * or a devnet's `customNetwork(...)`. Every address is checked against it.
     */
    network: NetworkInput;
    /** The wallet that pays, gets the change, and signs. */
    wallet: TxWallet;
    /** The Settings instance that can pause redemptions. */
    settings: SettingsRef;
};
export declare class GiftCardContract {
    private readonly provider;
    private readonly wallet;
    private readonly settings;
    private readonly builder;
    private readonly giftCardCompiledCode;
    private readonly redeemCompiledCode;
    constructor(input: GiftCardContractInput);
    /** Apply the (token name, seed UTxO) parameters to the one-shot mint policy. */
    private giftCardCbor;
    /**
     * Apply the (token name, policy id, settings policy, settings token name)
     * parameters to the redeem spend script.
     */
    private redeemCbor;
    /**
     * Derive the parameterised scripts, policy id, and redeem address for a gift
     * card seeded by `seedUtxo`. Pure: no wallet or network access, so it is safe
     * to call from a frontend to preview an address.
     */
    getScripts(tokenName: string, seedUtxo: SeedUtxo): GiftCardScripts;
    /**
     * Build a transaction that mints a unique gift-card token and locks
     * `giftValue` at the redeem script address. Creating works while the
     * protocol is paused; only redeeming is gated. Returns the built, UNSIGNED
     * transaction: `await built.sign()` then `await built.submit()` (the wallet
     * signs), or hand `built.tx` to your own signer.
     */
    createGiftCard: (tokenName: string, giftValue: GiftValue) => Promise<BuiltTx>;
    /**
     * Build a transaction that burns a gift-card token and releases the locked
     * assets to the wallet. The Settings UTxO is attached as a reference input;
     * the build fails script evaluation while the protocol is paused.
     * `giftCardUtxo` is the UTxO sitting at the redeem script address (see
     * `getGiftCardUtxo`). Returns the built, UNSIGNED transaction, as
     * `createGiftCard` does.
     */
    redeemGiftCard: (giftCardUtxo: UTxO) => Promise<BuiltTx>;
    /**
     * Find the gift-card UTxO produced by a `createGiftCard` transaction: the
     * output carrying an inline datum (the one locked at the redeem address).
     */
    getGiftCardUtxo: (txHash: string) => Promise<UTxO | undefined>;
}
//# sourceMappingURL=contract.d.ts.map