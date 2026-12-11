/**
 * Vested incentive campaigns — MeshJS off-chain bindings.
 *
 * Framework-agnostic (safe to import in a browser): the campaign validator is
 * parameterised by the contracts-library Settings instance and the linear
 * vesting script hash. The reward vesting UTxOs use the library's compiled
 * `linear_vesting` validator through `lockParts` / `claimParts`, so the vesting
 * rules are ContractsLibrary's, not a reimplementation.
 *
 * On-chain: `on-chain/validators/campaign.ak`.
 */
import { type BuiltTx, type IFetcher, type ISubmitter, type NetworkInput, type TxWallet, type UTxO } from "@meshsdk/core";
import { type Credential, type VestingDatum } from "@contracts-library/meshjs";
import { type SeedUtxo, type SettingsRef } from "./contract.js";
/** The chain surface the contract needs. A Mesh provider is both. */
export type CampaignProvider = IFetcher & ISubmitter;
/** Static, re-derivable campaign configuration. Persist it in campaigns.json. */
export type CampaignDeployment = {
    network: string;
    tokenName: string;
    tokenNameHex: string;
    seed: SeedUtxo;
    policyId: string;
    campaignAddress: string;
    settings: SettingsRef;
    rewardPolicy: string;
    rewardNameHex: string;
    lockPolicy: string;
    lockNameHex: string;
    rewardPerUser: string;
    budget: string;
    lockAmount: string;
    lockUntil: number;
    vestStart: number;
    vestEnd: number;
    vestRecovery: number;
    end: number;
    owner: Credential;
    ownerAddress: string;
    createdAt: number;
};
export type CampaignScripts = {
    campaignScript: string;
    campaignAddress: string;
    policyScript: string;
    policyId: string;
    unit: string;
    tokenNameHex: string;
    vestingAddress: string;
    vestingHash: string;
    receiptScript: string;
    receiptPolicyId: string;
};
export type CampaignDatum = {
    owner: Credential;
    nftPolicy: string;
    nftName: string;
    rewardPolicy: string;
    rewardName: string;
    rewardPerUser: bigint;
    budget: bigint;
    allocated: bigint;
    participants: bigint;
    lockPolicy: string;
    lockName: string;
    lockAmount: bigint;
    lockUntil: number;
    vestStart: number;
    vestEnd: number;
    vestRecovery: number;
    end: number;
    /** Credential hashes already enrolled (permanent uniqueness). */
    enrolled: string[];
    /** Policy of the per-(campaign, credential) receipt NFT. */
    receiptPolicy: string;
};
export type PositionDatum = {
    campaignNftPolicy: string;
    campaignNftName: string;
    user: Credential;
    lockPolicy: string;
    lockName: string;
    lockAmount: bigint;
    unlockAt: number;
    receiptPolicy: string;
};
export type CampaignView = {
    campaign: CampaignDatum;
    campaignUtxo: UTxO;
    positions: {
        utxo: UTxO;
        datum: PositionDatum;
    }[];
    vesting: {
        utxo: UTxO;
        datum: VestingDatum;
    }[];
    /** Locked principal across positions, in the lock asset's smallest unit. */
    tvl: bigint;
    /** Rewards allocated so far. */
    allocated: bigint;
    /** Rewards still sitting in vesting UTxOs (unclaimed). */
    remaining: bigint;
    /** Rewards already claimed. */
    claimed: bigint;
    /** Allocated reward per unit of TVL, scaled by 1e6. */
    costPerTvl: bigint;
};
/** Decode a `CampaignState.Campaign` inline datum. */
export declare function decodeCampaignDatum(plutusData: string): CampaignDatum;
/** Decode a `CampaignState.Position` inline datum. */
export declare function decodePositionDatum(plutusData: string): PositionDatum;
/** Decode a contracts-library linear vesting inline datum. */
export declare function decodeVestingDatum(plutusData: string): VestingDatum;
export type CreateCampaignArgs = {
    tokenName: string;
    rewardPolicy: string;
    rewardNameHex: string;
    rewardPerUser: bigint;
    budget: bigint;
    lockPolicy?: string;
    lockNameHex?: string;
    lockAmount: bigint;
    lockUntil: number;
    vestStart: number;
    vestEnd: number;
    vestRecovery: number;
    end: number;
    ownerAddress?: string;
};
export declare class CampaignContract {
    private readonly provider;
    private readonly wallet;
    private readonly settings;
    private readonly builder;
    private readonly networkId;
    constructor(input: {
        provider: CampaignProvider;
        wallet: TxWallet;
        network: NetworkInput;
        settings: SettingsRef;
        networkId: 0 | 1;
    });
    /** Apply the campaign and campaign-NFT parameters; derive the addresses. */
    getScripts(tokenName: string, seed: SeedUtxo): CampaignScripts;
    /** Create a campaign: mint its NFT, lock the reward budget, write the datum. */
    createCampaign(args: CreateCampaignArgs): Promise<{
        built: BuiltTx;
        scripts: CampaignScripts;
        seed: SeedUtxo;
        datum: CampaignDatum;
    }>;
    /** The campaign state UTxO (the one carrying the campaign NFT). */
    findCampaignUtxo(deployment: CampaignDeployment): Promise<UTxO | undefined>;
    /** Enroll the wallet (or `userAddress`) and create the vesting position. */
    enroll(deployment: CampaignDeployment, options?: {
        userAddress?: string;
    }): Promise<BuiltTx>;
    /** The wallet's (or `userAddress`'s) vesting UTxO for this campaign. */
    findVestingUtxo(deployment: CampaignDeployment, userAddress?: string): Promise<{
        utxo: UTxO;
        datum: VestingDatum;
    } | undefined>;
    /** Claim the currently vested reward (ContractsLibrary `claimParts`). */
    claim(deployment: CampaignDeployment, options?: {
        userAddress?: string;
        validFrom?: number;
    }): Promise<BuiltTx>;
    /** The wallet's (or `userAddress`'s) position UTxO for this campaign. */
    findPositionUtxo(deployment: CampaignDeployment, userAddress?: string): Promise<{
        utxo: UTxO;
        datum: PositionDatum;
    } | undefined>;
    /** Unlock the principal after `unlockAt`. */
    unlock(deployment: CampaignDeployment, options?: {
        userAddress?: string;
    }): Promise<BuiltTx>;
    /** Close the campaign after `end`, recovering the unallocated budget. */
    close(deployment: CampaignDeployment): Promise<BuiltTx>;
    /** Read the campaign, its positions and its vesting UTxOs. */
    status(deployment: CampaignDeployment): Promise<CampaignView>;
    /** Parameterised dev-only fungible token policy (on-chain test_token.ak). */
    getTestTokenScripts(tokenName: string, seed: SeedUtxo, quantity: bigint): {
        script: string;
        policyId: string;
        tokenNameHex: string;
        unit: string;
    };
    /** Mint a test reward token to the wallet (demo setup). */
    mintTestToken(tokenName: string, quantity: bigint, toAddress?: string): Promise<{
        built: BuiltTx;
        policyId: string;
        unit: string;
    }>;
}
//# sourceMappingURL=campaign.d.ts.map