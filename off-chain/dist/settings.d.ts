import { type BuiltTx, type Data, type IFetcher, type NetworkInput, type TxWallet, type UTxO } from "@meshsdk/core";
import { type SettingsDatum, type SettingsParams } from "@contracts-library/meshjs";
import { type GiftCardProvider, type SettingsRef } from "./contract.js";
/**
 * How long a propose transaction stays valid. It must outlast block production
 * (about 20 s on public networks) plus submission; apply waits for it to end.
 */
export declare const PROPOSE_TTL_MS = 180000;
/**
 * The chain's "now": the latest block's time (POSIX ms). Validity ranges built
 * from it never start ahead of the slot the node checks them against, as the
 * local clock can while the next block is pending.
 */
export declare function chainTime(fetcher: IFetcher): Promise<number>;
/**
 * Everything needed to re-derive a Settings instance: its one-shot seed UTxO,
 * the key that may propose and apply changes, and the apply delay. Persist it
 * (see `saveDeployment` in ./node.ts); gift cards are bound to it.
 */
export type SettingsDeployment = {
    seedUtxo: {
        txHash: string;
        outputIndex: number;
    };
    /** Payment key hash allowed to propose and apply changes. */
    authKeyHash: string;
    /** Minimum ms between a proposal's validity window and its apply. */
    applyDelay: number;
};
/** The current value and any pending proposal. */
export type SettingsState = {
    paused: boolean;
    pending: {
        paused: boolean;
        applyAfter: number;
    } | null;
};
/** The contracts-library parameters of a deployment. */
export declare function settingsParams(deployment: SettingsDeployment): SettingsParams;
/**
 * The parameterised settings script. The typed variant only accepts values
 * shaped `Constr(0, [_])`, which `ProtocolSettings` is.
 */
export declare function settingsScriptFor(deployment: SettingsDeployment): import("@meshsdk/common").PlutusScript;
/** The settings NFT and address the gift card's `redeem` validator reads. */
export declare function settingsRefFor(deployment: SettingsDeployment, networkId: number): SettingsRef;
/**
 * `ProtocolSettings { pause_protocol }` as Plutus data: `Constr 0 [Bool]`,
 * where `False` is `Constr 0 []` and `True` is `Constr 1 []`.
 */
export declare function protocolSettingsData(paused: boolean): Data;
/** Decode the Settings UTxO's inline datum. */
export declare function decodeSettings(datumCbor: string): {
    state: SettingsState;
    datum: SettingsDatum;
};
export type SettingsInput = {
    /**
     * Reads chain state (UTxOs, protocol parameters, cost models) and submits.
     * Give the wallet the same provider object (see `GiftCardProvider`).
     */
    provider: GiftCardProvider;
    /** The wallet that pays, signs, and holds the key that may change Settings. */
    wallet: TxWallet;
    /**
     * "preview", "preprod", "mainnet", or a devnet's `customNetwork(...)` (see
     * `resolveNetwork` in ./node.ts). Its slot clock turns the propose/apply
     * validity ranges into slots, and the local evaluator runs the scripts on it.
     */
    network: NetworkInput;
};
/**
 * Build the transaction that launches a new Settings instance owned by the
 * wallet's key: it spends a wallet UTxO as the one-shot seed, mints the settings
 * NFT and locks it with `{ pause_protocol: paused }`. Returns the built, UNSIGNED
 * transaction (`await built.sign()` then `await built.submit()`) and the
 * deployment to persist once it is submitted.
 */
export declare function launchSettings(input: SettingsInput & {
    applyDelay?: number;
    paused?: boolean;
}): Promise<{
    built: BuiltTx;
    deployment: SettingsDeployment;
}>;
/** A launched Settings instance: read it, propose a change, apply it. */
export declare class ProtocolSettings {
    readonly ref: SettingsRef;
    private readonly input;
    private readonly deployment;
    private readonly builder;
    constructor(input: SettingsInput & {
        deployment: SettingsDeployment;
    });
    /** The Settings UTxO and its decoded datum. */
    fetch(): Promise<{
        utxo: UTxO;
        state: SettingsState;
        datum: SettingsDatum;
    }>;
    /** The current value and any pending proposal. */
    read(): Promise<SettingsState>;
    /**
     * Build the transaction that proposes `{ pause_protocol: paused }`, valid
     * from `now` (default: the chain's). Returns the built, UNSIGNED transaction
     * and the earliest time (POSIX ms) it can be applied.
     */
    proposePaused(paused: boolean, now?: number): Promise<{
        built: BuiltTx;
        applyAfter: number;
    }>;
    /**
     * Build the transaction that makes the pending proposal current, valid from
     * `now` (default: the chain's). Fails if there is none, or if that time has
     * not reached its `applyAfter`. Returns the built, UNSIGNED transaction.
     */
    apply(now?: number): Promise<BuiltTx>;
}
//# sourceMappingURL=settings.d.ts.map