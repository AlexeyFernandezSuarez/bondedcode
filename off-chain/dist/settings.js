import { deserializeAddress, deserializeDatum, mConStr0, mConStr1, networkConfig, resolveScriptHash, toMeshUtxo, TxBuilder, } from "@meshsdk/core";
import { applyParts, launchParts, proposalTiming, proposeParts, SETTINGS_TOKEN_NAME, settingsScriptAddress, settingsTypedScript, } from "@contracts-library/meshjs";
import { findSettingsUtxo } from "./contract.js";
// Version note: @contracts-library/meshjs (package.json) ships the Settings
// validator that the on-chain code reads through contracts-library-aiken
// (../on-chain/aiken.toml). Bump the two together.
//
// The protocol's Settings instance, driven through @contracts-library/meshjs
// (beta). It holds one value, `{ pause_protocol: Bool }`, that the gift card's
// `redeem` validator reads. Changing it takes two transactions: `propose` writes
// the new value as pending, and `apply` makes it current once `applyDelay` ms
// have passed since the proposal's validity window closed. The library gives
// each transaction as Mesh `TxBuilder` parts; this module builds them, the same
// way ./contract.ts builds the gift-card transactions.
//
// Like ./contract.ts, this module has no Node-only dependencies.
/**
 * How long a propose transaction stays valid. It must outlast block production
 * (about 20 s on public networks) plus submission; apply waits for it to end.
 */
export const PROPOSE_TTL_MS = 180_000;
/**
 * The chain's "now": the latest block's time (POSIX ms). Validity ranges built
 * from it never start ahead of the slot the node checks them against, as the
 * local clock can while the next block is pending.
 */
export async function chainTime(fetcher) {
    const block = await fetcher.get("blocks/latest");
    return Number(block.time) * 1000;
}
/** The contracts-library parameters of a deployment. */
export function settingsParams(deployment) {
    const auth = { kind: "key", hash: deployment.authKeyHash };
    return {
        seedUtxo: deployment.seedUtxo,
        proposeAuth: auth,
        applyAuth: auth,
        applyDelay: deployment.applyDelay,
        settingsTokenName: SETTINGS_TOKEN_NAME,
    };
}
/**
 * The parameterised settings script. The typed variant only accepts values
 * shaped `Constr(0, [_])`, which `ProtocolSettings` is.
 */
export function settingsScriptFor(deployment) {
    return settingsTypedScript(settingsParams(deployment));
}
/** The settings NFT and address the gift card's `redeem` validator reads. */
export function settingsRefFor(deployment, networkId) {
    const script = settingsScriptFor(deployment);
    return {
        policyId: resolveScriptHash(script.code, script.version),
        tokenName: SETTINGS_TOKEN_NAME,
        address: settingsScriptAddress(script, networkId),
    };
}
/**
 * `ProtocolSettings { pause_protocol }` as Plutus data: `Constr 0 [Bool]`,
 * where `False` is `Constr 0 []` and `True` is `Constr 1 []`.
 */
export function protocolSettingsData(paused) {
    return mConStr0([paused ? mConStr1([]) : mConStr0([])]);
}
/**
 * A Plutus constructor index, or null for any other value. Every JS object
 * inherits a `constructor` property, so check its type, not its presence.
 */
function constrIndex(value) {
    const index = value?.constructor;
    return typeof index === "number" || typeof index === "bigint" ? Number(index) : null;
}
function decodePaused(value) {
    const flag = constrIndex(value?.fields?.[0]);
    if (constrIndex(value) !== 0 || (flag !== 0 && flag !== 1)) {
        throw new Error("Settings value is not a ProtocolSettings record");
    }
    return flag === 1;
}
/** Plutus `Option`: `Constr 0 [x]` is Some(x), `Constr 1 []` is None. */
function decodeOption(value) {
    return constrIndex(value) === 0 ? (value?.fields?.[0] ?? null) : null;
}
/** Decode the Settings UTxO's inline datum. */
export function decodeSettings(datumCbor) {
    const json = deserializeDatum(datumCbor);
    const [current, next, nextApply] = json.fields ?? [];
    const paused = decodePaused(current);
    const nextValue = decodeOption(next);
    const nextApplyValue = decodeOption(nextApply);
    const pending = nextValue && nextApplyValue?.int !== undefined
        ? { paused: decodePaused(nextValue), applyAfter: Number(nextApplyValue.int) }
        : null;
    return {
        state: { paused, pending },
        datum: {
            current: protocolSettingsData(paused),
            next: pending ? protocolSettingsData(pending.paused) : null,
            nextApply: pending ? pending.applyAfter : null,
        },
    };
}
/** The payment key hash behind a change address. */
function paymentKeyHash(address) {
    const { pubKeyHash } = deserializeAddress(address);
    if (!pubKeyHash)
        throw new Error("The wallet's change address has no payment key");
    return pubKeyHash;
}
/**
 * Build the transaction that launches a new Settings instance owned by the
 * wallet's key: it spends a wallet UTxO as the one-shot seed, mints the settings
 * NFT and locks it with `{ pause_protocol: paused }`. Returns the built, UNSIGNED
 * transaction (`await built.sign()` then `await built.submit()`) and the
 * deployment to persist once it is submitted.
 */
export async function launchSettings(input) {
    const builder = new TxBuilder({ network: input.network, provider: input.provider });
    const { utxos, changeAddress } = await builder.readPayer(input.wallet);
    const seed = utxos[0];
    if (seed === undefined)
        throw new Error("No UTxOs found in wallet");
    const authKeyHash = paymentKeyHash(changeAddress);
    const deployment = {
        seedUtxo: { txHash: seed.txHash, outputIndex: seed.outputIndex },
        authKeyHash,
        applyDelay: input.applyDelay ?? 0,
    };
    const parts = launchParts({
        script: settingsScriptFor(deployment),
        seedUtxo: toMeshUtxo(seed),
        datum: {
            current: protocolSettingsData(input.paused ?? false),
            next: null,
            nextApply: null,
        },
        applyAuth: { kind: "key", hash: authKeyHash },
        networkId: networkConfig(input.network).networkId === 1 ? 1 : 0,
    });
    const built = await builder.build(parts, { payer: input.wallet });
    return { built, deployment };
}
/** A launched Settings instance: read it, propose a change, apply it. */
export class ProtocolSettings {
    ref;
    input;
    deployment;
    builder;
    constructor(input) {
        this.input = input;
        this.deployment = input.deployment;
        this.ref = settingsRefFor(input.deployment, networkConfig(input.network).networkId);
        this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    }
    /** The Settings UTxO and its decoded datum. */
    async fetch() {
        const utxo = await findSettingsUtxo(this.input.provider, this.ref);
        if (utxo === undefined) {
            throw new Error(`Settings UTxO not found at ${this.ref.address}. ` +
                "Launch it first (`just settings-init`).");
        }
        return { utxo, ...decodeSettings(utxo.output.plutusData) };
    }
    /** The current value and any pending proposal. */
    async read() {
        return (await this.fetch()).state;
    }
    /**
     * Build the transaction that proposes `{ pause_protocol: paused }`, valid
     * from `now` (default: the chain's). Returns the built, UNSIGNED transaction
     * and the earliest time (POSIX ms) it can be applied.
     */
    async proposePaused(paused, now) {
        const validFrom = now ?? (await chainTime(this.input.provider));
        const { utxo, datum } = await this.fetch();
        const timing = {
            validFrom,
            applyDelay: this.deployment.applyDelay,
            ttlMs: PROPOSE_TTL_MS,
        };
        const parts = proposeParts({
            ...timing,
            script: settingsScriptFor(this.deployment),
            settingsUtxo: utxo,
            datum,
            newValue: protocolSettingsData(paused),
            proposeAuth: { kind: "key", hash: this.deployment.authKeyHash },
        });
        const built = await this.builder.build(parts, { payer: this.input.wallet });
        return { built, applyAfter: proposalTiming(timing).nextApply };
    }
    /**
     * Build the transaction that makes the pending proposal current, valid from
     * `now` (default: the chain's). Fails if there is none, or if that time has
     * not reached its `applyAfter`. Returns the built, UNSIGNED transaction.
     */
    async apply(now) {
        const validFrom = now ?? (await chainTime(this.input.provider));
        const { utxo, datum } = await this.fetch();
        const parts = applyParts({
            script: settingsScriptFor(this.deployment),
            settingsUtxo: utxo,
            datum,
            validFrom,
            applyAuth: { kind: "key", hash: this.deployment.authKeyHash },
        });
        return this.builder.build(parts, { payer: this.input.wallet });
    }
}
//# sourceMappingURL=settings.js.map