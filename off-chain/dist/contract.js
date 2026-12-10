import { applyParamsToScript, builtinByteString, deserializeDatum, mConStr0, mConStr1, mint, output, outputReference, referenceInput, resolveScriptHash, spend, stringToHex, TxBuilder, } from "@meshsdk/core";
import { bundledBlueprint } from "./blueprint.generated.js";
// Core, framework-agnostic bindings for the GiftCard contract, gated by the
// contracts-library Settings protocol (beta). This module has no Node-only
// dependencies (no `fs`), so it is safe to import in a browser frontend as well
// as a backend. The on-chain blueprint is bundled in at build time from
// ../blueprint/plutus.json (see scripts/bundle-blueprint.mjs), so the contract
// always knows its validators — consumers never supply them.
//
// The `redeem` validator reads the Settings UTxO (a reference input) and
// refuses to release a gift card while `pause_protocol` is true. Which Settings
// instance it reads is fixed by its parameters (`SettingsRef`).
/** Plutus language version the on-chain validators are compiled to. */
export const LANGUAGE_VERSION = "V3";
// Aiken prefixes validator titles with their module name, e.g.
// "giftcard.gift_card.mint". We match on the "<validator>.<purpose>" suffix so
// the lookup is independent of the module (file) name.
export function findValidator(blueprint, suffix) {
    const validator = blueprint.validators.find((v) => v.title === suffix || v.title.endsWith(`.${suffix}`));
    if (!validator) {
        const known = blueprint.validators.map((v) => v.title).join(", ");
        throw new Error(`Validator "${suffix}" not found in blueprint. Available: ${known}`);
    }
    return validator.compiledCode;
}
/** Pull the gift_card (mint) and redeem (spend) validators out of a blueprint. */
export function getGiftCardValidators(blueprint) {
    return {
        giftCard: findValidator(blueprint, "gift_card.mint"),
        redeem: findValidator(blueprint, "redeem.spend"),
    };
}
/** The blueprint inlined at build time, or null if none was bundled. */
export { bundledBlueprint };
/** Whether a blueprint was bundled into this build. */
export function hasBundledBlueprint() {
    return bundledBlueprint !== null;
}
/**
 * The GiftCard validators bundled at build time. Throws if none was bundled —
 * build the on-chain component and run the off-chain `just build`.
 */
export function getBundledValidators() {
    if (bundledBlueprint === null) {
        throw new Error("No blueprint was bundled into this build. Build the on-chain component " +
            "(its `just build` writes ../blueprint/plutus.json), then run the " +
            "off-chain `just build`.");
    }
    return getGiftCardValidators(bundledBlueprint);
}
/** The UTxO holding the settings NFT, or undefined if it isn't on chain. */
export async function findSettingsUtxo(fetcher, settings) {
    const utxos = await fetcher.fetchAddressUTxOs(settings.address, settings.policyId + settings.tokenName);
    return utxos.find((u) => u.output.plutusData !== undefined);
}
export class GiftCardContract {
    provider;
    wallet;
    settings;
    builder;
    giftCardCompiledCode;
    redeemCompiledCode;
    constructor(input) {
        this.provider = input.provider;
        this.wallet = input.wallet;
        this.settings = input.settings;
        // One builder builds every gift-card transaction. It reads protocol
        // parameters and cost models from the provider, and works out the scripts'
        // execution units with Mesh's local evaluator.
        this.builder = new TxBuilder({ network: input.network, provider: input.provider });
        const validators = getBundledValidators();
        this.giftCardCompiledCode = validators.giftCard;
        this.redeemCompiledCode = validators.redeem;
    }
    /** Apply the (token name, seed UTxO) parameters to the one-shot mint policy. */
    giftCardCbor(tokenNameHex, utxoTxHash, utxoTxId) {
        return applyParamsToScript(this.giftCardCompiledCode, [builtinByteString(tokenNameHex), outputReference(utxoTxHash, utxoTxId)], "JSON");
    }
    /**
     * Apply the (token name, policy id, settings policy, settings token name)
     * parameters to the redeem spend script.
     */
    redeemCbor(tokenNameHex, policyId) {
        return applyParamsToScript(this.redeemCompiledCode, [
            tokenNameHex,
            policyId,
            this.settings.policyId,
            this.settings.tokenName,
        ]);
    }
    /**
     * Derive the parameterised scripts, policy id, and redeem address for a gift
     * card seeded by `seedUtxo`. Pure: no wallet or network access, so it is safe
     * to call from a frontend to preview an address.
     */
    getScripts(tokenName, seedUtxo) {
        const tokenNameHex = stringToHex(tokenName);
        const giftCardScript = this.giftCardCbor(tokenNameHex, seedUtxo.txHash, seedUtxo.outputIndex);
        const policyId = resolveScriptHash(giftCardScript, LANGUAGE_VERSION);
        const redeemScript = this.redeemCbor(tokenNameHex, policyId);
        return {
            giftCardScript,
            policyId,
            redeemScript,
            redeemAddress: this.builder.scriptAddress({
                code: redeemScript,
                version: LANGUAGE_VERSION,
            }),
            unit: policyId + tokenNameHex,
        };
    }
    /**
     * Build a transaction that mints a unique gift-card token and locks
     * `giftValue` at the redeem script address. Creating works while the
     * protocol is paused; only redeeming is gated. Returns the built, UNSIGNED
     * transaction: `await built.sign()` then `await built.submit()` (the wallet
     * signs), or hand `built.tx` to your own signer.
     */
    createGiftCard = async (tokenName, giftValue) => {
        // The one-shot policy is parameterised by a UTxO the transaction spends,
        // so the token can never be minted again: take one of the wallet's.
        const { utxos } = await this.builder.readPayer(this.wallet);
        const seed = utxos[0];
        if (seed === undefined)
            throw new Error("No UTxOs found in wallet");
        const tokenNameHex = stringToHex(tokenName);
        const { giftCardScript, redeemAddress, unit } = this.getScripts(tokenName, seed);
        return this.builder.build([
            spend.pubKey({ utxo: seed, label: "seed" }),
            mint.plutus({
                script: { code: giftCardScript, version: LANGUAGE_VERSION },
                redeemer: { data: mConStr0([]) },
                assets: { [tokenNameHex]: 1n },
            }),
            output({
                address: redeemAddress,
                value: { ...giftValue, [unit]: 1n },
                // The redeem side re-derives the scripts from this datum.
                datum: {
                    type: "inline",
                    data: [seed.txHash, seed.outputIndex, tokenNameHex],
                },
                label: "giftCard",
            }),
        ], { payer: this.wallet });
    };
    /**
     * Build a transaction that burns a gift-card token and releases the locked
     * assets to the wallet. The Settings UTxO is attached as a reference input;
     * the build fails script evaluation while the protocol is paused.
     * `giftCardUtxo` is the UTxO sitting at the redeem script address (see
     * `getGiftCardUtxo`). Returns the built, UNSIGNED transaction, as
     * `createGiftCard` does.
     */
    redeemGiftCard = async (giftCardUtxo) => {
        const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
        if (settingsUtxo === undefined) {
            throw new Error(`Settings UTxO not found at ${this.settings.address}. ` +
                "Launch the Settings instance first (`just settings-init`).");
        }
        const inlineDatum = deserializeDatum(giftCardUtxo.output.plutusData).list;
        const paramTxHash = inlineDatum[0].bytes;
        const paramTxId = Number(inlineDatum[1].int);
        const tokenNameHex = inlineDatum[2].bytes;
        const giftCardScript = this.giftCardCbor(tokenNameHex, paramTxHash, paramTxId);
        const policyId = resolveScriptHash(giftCardScript, LANGUAGE_VERSION);
        const redeemScript = this.redeemCbor(tokenNameHex, policyId);
        return this.builder.build([
            spend.plutus({
                utxo: giftCardUtxo,
                script: { code: redeemScript, version: LANGUAGE_VERSION },
                redeemer: { data: "" },
                label: "giftCard",
            }),
            mint.plutus({
                script: { code: giftCardScript, version: LANGUAGE_VERSION },
                redeemer: { data: mConStr1([]) },
                assets: { [tokenNameHex]: -1n },
            }),
            referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ], { payer: this.wallet });
    };
    /**
     * Find the gift-card UTxO produced by a `createGiftCard` transaction: the
     * output carrying an inline datum (the one locked at the redeem address).
     */
    getGiftCardUtxo = async (txHash) => {
        const utxos = await this.provider.fetchUTxOs(txHash);
        return utxos.find((u) => u.output.plutusData !== undefined);
    };
}
//# sourceMappingURL=contract.js.map