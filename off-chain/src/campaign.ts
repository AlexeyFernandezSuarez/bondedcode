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

import {
  applyParamsToScript,
  builtinByteString,
  type BuiltTx,
  deserializeDatum,
  type IFetcher,
  integer,
  type ISubmitter,
  mConStr0,
  mConStr1,
  mConStr2,
  mint,
  type NetworkInput,
  output,
  outputReference,
  referenceInput,
  resolvePaymentKeyHash,
  resolveScriptHash,
  spend,
  stringToHex,
  TxBuilder,
  type TxWallet,
  type UTxO,
  validity,
  type Data,
} from "@meshsdk/core";
import {
  authorizationParts,
  claimParts,
  credentialToData,
  lockParts,
  vestedQuantity,
  vestingScript,
  vestingScriptAddress,
  type Credential,
  type VestingDatum,
} from "@contracts-library/meshjs";

import {
  bundledBlueprint,
  findSettingsUtxo,
  findValidator,
  type SeedUtxo,
  type SettingsRef,
} from "./contract.js";
import { chainTime } from "./settings.js";

const LANGUAGE_VERSION = "V3" as const;
const MIN_ADA = 3_000_000n;
// The campaign state UTxO carries the `enrolled` set inside its datum, so its
// min-ADA grows with every enrollment (~5.7k lovelace per credential). Keep a
// reserve that covers the whole practical list instead of bumping it per tx:
// 10 ADA still clears min-ADA for ~1,000 credentials, far past the tx-size
// limit. The validator only requires the new state to keep at least the ADA it
// had, so the reserve flows from enrollment to enrollment.
const STATE_ADA = 10_000_000n;

// ---------------------------------------------------------------- data model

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

/**
 * Every script and address for one campaign. The campaign and receipt scripts
 * are parameterized by the Settings instance, the vesting script hash, the
 * campaign NFT and the receipt policy, so each campaign has its own address.
 */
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

/**
 * Campaign state as stored in the state UTxO datum. It carries the immutable
 * configuration plus the mutable counters and the `enrolled` set that enforces
 * one enrollment per credential.
 */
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
};

/**
 * Position state: the locked principal of one participant. `unlock_at` is the
 * campaign-wide lock deadline; the receipt NFT lives in this UTxO.
 */
export type PositionDatum = {
  campaignNftPolicy: string;
  campaignNftName: string;
  user: Credential;
  lockPolicy: string;
  lockName: string;
  lockAmount: bigint;
  unlockAt: number;
};

/**
 * Dashboard view: the campaign datum plus every position and vesting UTxO at
 * the campaign's addresses, with the aggregate accounting derived from them.
 */
export type CampaignView = {
  campaign: CampaignDatum;
  campaignUtxo: UTxO;
  positions: { utxo: UTxO; datum: PositionDatum }[];
  vesting: { utxo: UTxO; datum: VestingDatum }[];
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

type Json = {
  constructor?: number | bigint;
  fields?: Json[];
  list?: Json[];
  bytes?: string;
  int?: number | bigint;
};

// ---------------------------------------------------------------- datum codec

/** Decode the ledger JSON shape returned by Mesh into a byte string (hex). */
function decodeBytes(value: Json | undefined): string {
  return value?.bytes ?? "";
}

/** Decode the ledger JSON shape into a BigInt (amounts are arbitrary precision). */
function decodeInt(value: Json | undefined): bigint {
  return BigInt(value?.int ?? 0);
}

/** Decode a ledger credential (`Constr(0, [keyHash])` or `Constr(1, [scriptHash])`). */
function decodeCredential(value: Json | undefined): Credential {
  const kind = Number(value?.constructor ?? 0);
  const hash = decodeBytes(value?.fields?.[0]);
  return kind === 1 ? { kind: "script", hash } : { kind: "key", hash };
}

/** Decode a `CampaignState.Campaign` inline datum. */
/** Decode a campaign state datum from its inline Plutus data. */
export function decodeCampaignDatum(plutusData: string): CampaignDatum {
  const state = deserializeDatum<Json>(plutusData);
  const f = state?.fields?.[0]?.fields;
  if (!f || f.length < 17) throw new Error("Not a campaign datum");
  return {
    owner: decodeCredential(f[0]),
    nftPolicy: decodeBytes(f[1]),
    nftName: decodeBytes(f[2]),
    rewardPolicy: decodeBytes(f[3]),
    rewardName: decodeBytes(f[4]),
    rewardPerUser: decodeInt(f[5]),
    budget: decodeInt(f[6]),
    allocated: decodeInt(f[7]),
    participants: decodeInt(f[8]),
    lockPolicy: decodeBytes(f[9]),
    lockName: decodeBytes(f[10]),
    lockAmount: decodeInt(f[11]),
    lockUntil: Number(decodeInt(f[12])),
    vestStart: Number(decodeInt(f[13])),
    vestEnd: Number(decodeInt(f[14])),
    vestRecovery: Number(decodeInt(f[15])),
    end: Number(decodeInt(f[16])),
    enrolled: (f[17]?.list ?? []).map((item) => item?.bytes ?? ""),
  };
}

/** Decode a `CampaignState.Position` inline datum. */
/** Decode a position datum from its inline Plutus data. */
export function decodePositionDatum(plutusData: string): PositionDatum {
  const state = deserializeDatum<Json>(plutusData);
  if (Number(state?.constructor ?? 0) !== 1) throw new Error("Not a position datum");
  const f = state?.fields?.[0]?.fields;
  if (!f || f.length < 7) throw new Error("Not a position datum");
  return {
    campaignNftPolicy: decodeBytes(f[0]),
    campaignNftName: decodeBytes(f[1]),
    user: decodeCredential(f[2]),
    lockPolicy: decodeBytes(f[3]),
    lockName: decodeBytes(f[4]),
    lockAmount: decodeInt(f[5]),
    unlockAt: Number(decodeInt(f[6])),
  };
}

/** Decode a contracts-library linear vesting inline datum. */
/** Decode a ContractsLibrary vesting datum from its inline Plutus data. */
export function decodeVestingDatum(plutusData: string): VestingDatum {
  const datum = deserializeDatum<Json>(plutusData);
  const f = datum?.fields;
  if (!f || f.length < 6) throw new Error("Not a vesting datum");
  return {
    beneficiary: decodeCredential(f[0]),
    locker: decodeCredential(f[1]),
    vesting: (f[2]?.list ?? []).map((asset) => ({
      policyId: decodeBytes(asset.fields?.[0]),
      assetName: decodeBytes(asset.fields?.[1]),
      total: decodeInt(asset.fields?.[2]),
    })),
    startTime: Number(decodeInt(f[3])),
    endTime: Number(decodeInt(f[4])),
    recoveryTime: Number(decodeInt(f[5])),
  };
}

const bytesData = (hex: string): Data => hex as unknown as Data;
const intData = (n: bigint | number): Data => n as unknown as Data;

function campaignDatumData(c: CampaignDatum): Data {
  return mConStr0([
    credentialToData(c.owner),
    bytesData(c.nftPolicy),
    bytesData(c.nftName),
    bytesData(c.rewardPolicy),
    bytesData(c.rewardName),
    intData(c.rewardPerUser),
    intData(c.budget),
    intData(c.allocated),
    intData(c.participants),
    bytesData(c.lockPolicy),
    bytesData(c.lockName),
    intData(c.lockAmount),
    intData(c.lockUntil),
    intData(c.vestStart),
    intData(c.vestEnd),
    intData(c.vestRecovery),
    intData(c.end),
    c.enrolled.map((hash) => bytesData(hash)) as unknown as Data,
  ]);
}

function campaignStateData(c: CampaignDatum): Data {
  return mConStr0([campaignDatumData(c)]);
}

function positionDatumData(p: PositionDatum): Data {
  return mConStr0([
    bytesData(p.campaignNftPolicy),
    bytesData(p.campaignNftName),
    credentialToData(p.user),
    bytesData(p.lockPolicy),
    bytesData(p.lockName),
    intData(p.lockAmount),
    intData(p.unlockAt),
  ]);
}

function positionStateData(p: PositionDatum): Data {
  return mConStr1([positionDatumData(p)]);
}

function enrollRedeemer(user: Credential): Data {
  return mConStr0([credentialToData(user)]);
}

function assetQuantity(utxo: UTxO, unit: string): bigint {
  const found = utxo.output.amount.find((a) => a.unit === unit);
  return found ? BigInt(found.quantity) : 0n;
}

function unit(policy: string, name: string): string {
  return policy === "" ? "lovelace" : policy + name;
}

// ---------------------------------------------------------------- contract

/**
 * Input of `createCampaign`. Asset names are hex; amounts are BigInt in the
 * asset's smallest unit; times are POSIX milliseconds.
 */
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

/**
 * Off-chain bindings for one campaign family (a Settings instance and the
 * ContractsLibrary vesting script). Every method that writes takes the
 * deployment it belongs to, so one instance can serve several campaigns.
 */
export class CampaignContract {
  private readonly provider: CampaignProvider;
  private readonly wallet: TxWallet;
  private readonly settings: SettingsRef;
  private readonly builder: TxBuilder;
  private readonly networkId: 0 | 1;

  constructor(input: {
    provider: CampaignProvider;
    wallet: TxWallet;
    network: NetworkInput;
    settings: SettingsRef;
    networkId: 0 | 1;
  }) {
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.settings = input.settings;
    this.networkId = input.networkId;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
  }

  /** Apply the campaign and campaign-NFT parameters; derive the addresses. */
  getScripts(tokenName: string, seed: SeedUtxo): CampaignScripts {
    if (!bundledBlueprint) throw new Error("No blueprint bundled");
    const tokenNameHex = stringToHex(tokenName);
    const policyScript = applyParamsToScript(
      findValidator(bundledBlueprint, "policy_nft.mint"),
      [builtinByteString(tokenNameHex), outputReference(seed.txHash, seed.outputIndex)],
      "JSON",
    );
    const policyId = resolveScriptHash(policyScript, LANGUAGE_VERSION);
    const vesting = vestingScript();
    const vestingHash = resolveScriptHash(vesting.code, vesting.version);
    const receiptScript = applyParamsToScript(
      findValidator(bundledBlueprint, "receipt.mint"),
      [builtinByteString(policyId), builtinByteString(tokenNameHex)],
      "JSON",
    );
    const receiptPolicyId = resolveScriptHash(receiptScript, LANGUAGE_VERSION);
    const campaignScript = applyParamsToScript(
      findValidator(bundledBlueprint, "campaign.spend"),
      [
        builtinByteString(this.settings.policyId),
        builtinByteString(this.settings.tokenName),
        builtinByteString(vestingHash),
        builtinByteString(receiptPolicyId),
      ],
      "JSON",
    );
    return {
      campaignScript,
      campaignAddress: this.builder.scriptAddress({
        code: campaignScript,
        version: LANGUAGE_VERSION,
      }),
      receiptScript,
      receiptPolicyId,
      policyScript,
      policyId,
      unit: policyId + tokenNameHex,
      tokenNameHex,
      vestingAddress: vestingScriptAddress(this.networkId),
      vestingHash,
    };
  }

  /** Create a campaign: mint its NFT, lock the reward budget, write the datum. */
  async createCampaign(args: CreateCampaignArgs): Promise<{
    built: BuiltTx;
    scripts: CampaignScripts;
    seed: SeedUtxo;
    datum: CampaignDatum;
  }> {
    const { utxos } = await this.builder.readPayer(this.wallet);
    const seed = utxos[0];
    if (seed === undefined) throw new Error("Wallet has no UTxOs to seed the campaign");
    const seedRef = { txHash: seed.txHash, outputIndex: seed.outputIndex };
    const scripts = this.getScripts(args.tokenName, seedRef);

    const ownerAddress = args.ownerAddress ?? (await this.wallet.getChangeAddress());
    const owner: Credential = {
      kind: "key",
      hash: resolvePaymentKeyHash(ownerAddress),
    };
    const datum: CampaignDatum = {
      owner,
      nftPolicy: scripts.policyId,
      nftName: scripts.tokenNameHex,
      rewardPolicy: args.rewardPolicy,
      rewardName: args.rewardNameHex,
      rewardPerUser: args.rewardPerUser,
      budget: args.budget,
      allocated: 0n,
      participants: 0n,
      lockPolicy: args.lockPolicy ?? "",
      lockName: args.lockNameHex ?? "",
      lockAmount: args.lockAmount,
      lockUntil: args.lockUntil,
      vestStart: args.vestStart,
      vestEnd: args.vestEnd,
      vestRecovery: args.vestRecovery,
      end: args.end,
      enrolled: [],
    };

    const rewardUnit = args.rewardPolicy + args.rewardNameHex;
    const built = await this.builder.build(
      [
        spend.pubKey({ utxo: seed, label: "seed" }),
        mint.plutus({
          script: { code: scripts.policyScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([]) },
          assets: { [scripts.tokenNameHex]: 1n },
          label: "campaignNft",
        }),
        output({
          address: scripts.campaignAddress,
          value: {
            lovelace: STATE_ADA,
            [scripts.unit]: 1n,
            [rewardUnit]: args.budget,
          },
          datum: { type: "inline", data: campaignStateData(datum) },
          label: "campaign",
        }),
      ],
      { payer: this.wallet },
    );

    return { built, scripts, seed: seedRef, datum };
  }

  /**
   * The campaign state UTxO: the output at the campaign address that carries
   * the campaign NFT and an inline datum.
   */
  async findCampaignUtxo(deployment: CampaignDeployment): Promise<UTxO | undefined> {
    const scripts = this.getScripts(deployment.tokenName, deployment.seed);
    const utxos = await this.provider.fetchAddressUTxOs(
      scripts.campaignAddress,
      scripts.unit,
    );
    return utxos.find((u) => u.output.plutusData !== undefined);
  }

  /**
   * Enroll a credential and create its position plus vesting UTxO.
   *
   * The payer signs for the participant, the campaign keeps exactly
   * `budget - allocated` reward, the state datum prepends the credential hash
   * to `enrolled` (Aiken's `list.push` prepends), and the receipt policy mints
   * one NFT named after the credential.
   */
  async enroll(
    deployment: CampaignDeployment,
    options: { userAddress?: string } = {},
  ): Promise<BuiltTx> {
    const campaignUtxo = await this.findCampaignUtxo(deployment);
    if (!campaignUtxo?.output.plutusData) {
      throw new Error("Campaign UTxO not found");
    }
    const c = decodeCampaignDatum(campaignUtxo.output.plutusData);
    const scripts = this.getScripts(deployment.tokenName, deployment.seed);

    const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
    if (!settingsUtxo) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. Run the Settings init first.`,
      );
    }

    const userAddress = options.userAddress ?? (await this.wallet.getChangeAddress());
    const user: Credential = { kind: "key", hash: resolvePaymentKeyHash(userAddress) };
    const userHash = user.hash;

    if (c.enrolled.includes(userHash)) {
      throw new Error("Already enrolled in this campaign");
    }

    const c2: CampaignDatum = {
      ...c,
      allocated: c.allocated + c.rewardPerUser,
      participants: c.participants + 1n,
      // Aiken's list.push prepends (`[elem, ..self]`); the datum must match the
      // validator's expected `enrolled` set exactly.
      enrolled: [userHash, ...c.enrolled],
    };
    const position: PositionDatum = {
      campaignNftPolicy: c.nftPolicy,
      campaignNftName: c.nftName,
      user,
      lockPolicy: c.lockPolicy,
      lockName: c.lockName,
      lockAmount: c.lockAmount,
      unlockAt: c.lockUntil,
    };
    const vesting: VestingDatum = {
      beneficiary: user,
      locker: c.owner,
      vesting: [
        {
          policyId: c.rewardPolicy,
          assetName: c.rewardName,
          total: c.rewardPerUser,
        },
      ],
      startTime: c.vestStart,
      endTime: c.vestEnd,
      recoveryTime: c.vestRecovery,
    };

    const nftUnit = c.nftPolicy + c.nftName;
    const rewardUnit = c.rewardPolicy + c.rewardName;
    const remaining = c.budget - c2.allocated;
    const stateValue: Record<string, bigint> = { lovelace: STATE_ADA, [nftUnit]: 1n };
    if (remaining > 0n) stateValue[rewardUnit] = remaining;

    const receiptUnit = scripts.receiptPolicyId + userHash;
    const positionValue: Record<string, bigint> =
      c.lockPolicy === ""
        ? { lovelace: c.lockAmount + MIN_ADA, [receiptUnit]: 1n }
        : {
            lovelace: MIN_ADA,
            [c.lockPolicy + c.lockName]: c.lockAmount,
            [receiptUnit]: 1n,
          };

    // The on-chain validator requires the enrollment interval to be entirely
    // before `end` and `lock_until`. Use chain time and a 2s safety buffer.
    const now = await chainTime(this.provider);
    const until = Math.min(c.end, c.lockUntil) - 2_000;
    if (until <= now) {
      throw new Error("Campaign enrollment window is closed");
    }

    return this.builder.build(
      [
        spend.plutus({
          utxo: campaignUtxo,
          script: { code: scripts.campaignScript, version: LANGUAGE_VERSION },
          redeemer: { data: enrollRedeemer(user) },
          label: "campaign",
        }),
        ...authorizationParts(user, undefined),
        mint.plutus({
          script: { code: scripts.receiptScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([]) },
          assets: { [userHash]: 1n },
          label: "receipt",
        }),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        output({
          address: scripts.campaignAddress,
          value: stateValue,
          datum: { type: "inline", data: campaignStateData(c2) },
          label: "campaignState",
        }),
        output({
          address: scripts.campaignAddress,
          value: positionValue,
          datum: { type: "inline", data: positionStateData(position) },
          label: "position",
        }),
        ...lockParts({
          datum: vesting,
          networkId: this.networkId,
          minUtxoLovelace: MIN_ADA,
        }),
        validity({ from: now, until }),
      ],
      { payer: this.wallet },
    );
  }

  /** The wallet's (or `userAddress`'s) vesting UTxO for this campaign. */
  async findVestingUtxo(
    deployment: CampaignDeployment,
    userAddress?: string,
  ): Promise<{ utxo: UTxO; datum: VestingDatum } | undefined> {
    const scripts = this.getScripts(deployment.tokenName, deployment.seed);
    const address = userAddress ?? (await this.wallet.getChangeAddress());
    const user: Credential = { kind: "key", hash: resolvePaymentKeyHash(address) };
    const utxos = await this.provider.fetchAddressUTxOs(
      scripts.vestingAddress,
      deployment.rewardPolicy + deployment.rewardNameHex,
    );
    for (const utxo of utxos) {
      if (!utxo.output.plutusData) continue;
      try {
        const datum = decodeVestingDatum(utxo.output.plutusData);
        if (
          datum.beneficiary.kind === user.kind &&
          datum.beneficiary.hash === user.hash &&
          datum.startTime === Number(deployment.vestStart) &&
          datum.endTime === Number(deployment.vestEnd)
        ) {
          return { utxo, datum };
        }
      } catch {
        // not a vesting datum
      }
    }
    return undefined;
  }

  /**
   * Claim the reward vested at `validFrom` (ContractsLibrary `claimParts`).
   * Reverts with "Nothing vested yet" before the vesting start.
   */
  async claim(
    deployment: CampaignDeployment,
    options: { userAddress?: string; validFrom?: number } = {},
  ): Promise<BuiltTx> {
    const found = await this.findVestingUtxo(deployment, options.userAddress);
    if (!found) throw new Error("No vesting UTxO for this user");
    const validFrom = options.validFrom ?? (await chainTime(this.provider));
    const vested = vestedQuantity(
      found.datum.vesting[0].total,
      found.datum.startTime,
      found.datum.endTime,
      validFrom,
    );
    if (vested <= 0n) throw new Error("Nothing vested yet");
    return this.builder.build(
      claimParts({ vestingUtxo: found.utxo, datum: found.datum, validFrom, minUtxoLovelace: MIN_ADA }),
      { payer: this.wallet },
    );
  }

  /** The wallet's (or `userAddress`'s) position UTxO for this campaign. */
  async findPositionUtxo(
    deployment: CampaignDeployment,
    userAddress?: string,
  ): Promise<{ utxo: UTxO; datum: PositionDatum } | undefined> {
    const scripts = this.getScripts(deployment.tokenName, deployment.seed);
    const address = userAddress ?? (await this.wallet.getChangeAddress());
    const user: Credential = { kind: "key", hash: resolvePaymentKeyHash(address) };
    const utxos = await this.provider.fetchAddressUTxOs(scripts.campaignAddress);
    for (const utxo of utxos) {
      if (!utxo.output.plutusData) continue;
      try {
        const state = deserializeDatum<Json>(utxo.output.plutusData);
        if (Number(state?.constructor ?? 0) !== 1) continue;
        const datum = decodePositionDatum(utxo.output.plutusData);
        if (
          datum.user.kind === user.kind &&
          datum.user.hash === user.hash &&
          datum.campaignNftPolicy === deployment.policyId &&
          datum.campaignNftName === deployment.tokenNameHex
        ) {
          return { utxo, datum };
        }
      } catch {
        // not a position datum
      }
    }
    return undefined;
  }

  /**
   * Return the principal after `unlockAt` and burn the receipt NFT. The output
   * goes to the position's participant; the validator requires the burn.
   */
  async unlock(
    deployment: CampaignDeployment,
    options: { userAddress?: string } = {},
  ): Promise<BuiltTx> {
    const found = await this.findPositionUtxo(deployment, options.userAddress);
    if (!found) throw new Error("No position UTxO for this user");
    const scripts = this.getScripts(deployment.tokenName, deployment.seed);
    const address = options.userAddress ?? (await this.wallet.getChangeAddress());
    const p = found.datum;
    const value: Record<string, bigint> =
      p.lockPolicy === ""
        ? { lovelace: p.lockAmount + MIN_ADA }
        : { lovelace: MIN_ADA, [p.lockPolicy + p.lockName]: p.lockAmount };

    return this.builder.build(
      [
        spend.plutus({
          utxo: found.utxo,
          script: { code: scripts.campaignScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr2([]) },
          label: "position",
        }),
        ...authorizationParts(p.user, undefined),
        mint.plutus({
          script: { code: scripts.receiptScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([]) },
          assets: { [p.user.hash]: -1n },
          label: "receiptBurn",
        }),
        output({ address, value, label: "unlock" }),
        validity({ from: p.unlockAt }),
      ],
      { payer: this.wallet },
    );
  }

  /** Close the campaign after `end`, recovering the unallocated budget. */
  async close(deployment: CampaignDeployment): Promise<BuiltTx> {
    const campaignUtxo = await this.findCampaignUtxo(deployment);
    if (!campaignUtxo?.output.plutusData) {
      throw new Error("Campaign UTxO not found");
    }
    const c = decodeCampaignDatum(campaignUtxo.output.plutusData);
    const scripts = this.getScripts(deployment.tokenName, deployment.seed);
    const ownerAddress = await this.wallet.getChangeAddress();
    const remaining = c.budget - c.allocated;
    const nftUnit = c.nftPolicy + c.nftName;
    const rewardUnit = c.rewardPolicy + c.rewardName;
    // The validator requires the owner output to keep the state UTxO's ADA.
    const stateAda = BigInt(
      campaignUtxo.output.amount.find((asset) => asset.unit === "lovelace")
        ?.quantity ?? MIN_ADA,
    );
    const value: Record<string, bigint> = { lovelace: stateAda, [nftUnit]: 1n };
    if (remaining > 0n) value[rewardUnit] = remaining;

    return this.builder.build(
      [
        spend.plutus({
          utxo: campaignUtxo,
          script: { code: scripts.campaignScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([]) },
          label: "campaign",
        }),
        ...authorizationParts(c.owner, undefined),
        output({ address: ownerAddress, value, label: "close" }),
        validity({ from: c.end }),
      ],
      { payer: this.wallet },
    );
  }

  /** Read the campaign, its positions and its vesting UTxOs. */
  async status(deployment: CampaignDeployment): Promise<CampaignView> {
    const campaignUtxo = await this.findCampaignUtxo(deployment);
    if (!campaignUtxo?.output.plutusData) {
      throw new Error("Campaign UTxO not found");
    }
    const campaign = decodeCampaignDatum(campaignUtxo.output.plutusData);
    const scripts = this.getScripts(deployment.tokenName, deployment.seed);

    const utxos = await this.provider.fetchAddressUTxOs(scripts.campaignAddress);
    const positions = utxos.flatMap((utxo) => {
      if (!utxo.output.plutusData) return [];
      try {
        const state = deserializeDatum<Json>(utxo.output.plutusData);
        if (Number(state?.constructor ?? 0) !== 1) return [];
        const datum = decodePositionDatum(utxo.output.plutusData);
        if (
          datum.campaignNftPolicy !== campaign.nftPolicy ||
          datum.campaignNftName !== campaign.nftName
        ) {
          return [];
        }
        return [{ utxo, datum }];
      } catch {
        return [];
      }
    });

    const vestingUtxos = await this.provider.fetchAddressUTxOs(
      scripts.vestingAddress,
      campaign.rewardPolicy + campaign.rewardName,
    );
    const vesting = vestingUtxos.flatMap((utxo) => {
      if (!utxo.output.plutusData) return [];
      try {
        const datum = decodeVestingDatum(utxo.output.plutusData);
        if (
          datum.locker.kind !== campaign.owner.kind ||
          datum.locker.hash !== campaign.owner.hash ||
          datum.startTime !== campaign.vestStart ||
          datum.endTime !== campaign.vestEnd ||
          datum.recoveryTime !== campaign.vestRecovery
        ) {
          return [];
        }
        if (
          !datum.vesting.some(
            (a) =>
              a.policyId === campaign.rewardPolicy &&
              a.assetName === campaign.rewardName &&
              a.total === campaign.rewardPerUser,
          )
        ) {
          return [];
        }
        return [{ utxo, datum }];
      } catch {
        return [];
      }
    });

    const rewardUnit = campaign.rewardPolicy + campaign.rewardName;
    const tvl = positions.reduce((sum, p) => sum + p.datum.lockAmount, 0n);
    const remaining = vesting.reduce(
      (sum, v) => sum + assetQuantity(v.utxo, rewardUnit),
      0n,
    );
    return {
      campaign,
      campaignUtxo,
      positions,
      vesting,
      tvl,
      allocated: campaign.allocated,
      remaining,
      claimed: campaign.allocated - remaining,
      costPerTvl: tvl > 0n ? (campaign.allocated * 1_000_000n) / tvl : 0n,
    };
  }

  // ------------------------------------------------------------- demo token

  /** Parameterised dev-only fungible token policy (on-chain test_token.ak). */
  getTestTokenScripts(
    tokenName: string,
    seed: SeedUtxo,
    quantity: bigint,
  ): { script: string; policyId: string; tokenNameHex: string; unit: string } {
    if (!bundledBlueprint) throw new Error("No blueprint bundled");
    const tokenNameHex = stringToHex(tokenName);
    const script = applyParamsToScript(
      findValidator(bundledBlueprint, "test_token.mint"),
      [
        builtinByteString(tokenNameHex),
        outputReference(seed.txHash, seed.outputIndex),
        integer(quantity),
      ],
      "JSON",
    );
    const policyId = resolveScriptHash(script, LANGUAGE_VERSION);
    return { script, policyId, tokenNameHex, unit: policyId + tokenNameHex };
  }

  /** Mint a test reward token to the wallet (demo setup). */
  async mintTestToken(
    tokenName: string,
    quantity: bigint,
    toAddress?: string,
  ): Promise<{ built: BuiltTx; policyId: string; unit: string }> {
    const { utxos } = await this.builder.readPayer(this.wallet);
    const seed = utxos[0];
    if (seed === undefined) throw new Error("Wallet has no UTxOs to seed the token");
    const scripts = this.getTestTokenScripts(
      tokenName,
      { txHash: seed.txHash, outputIndex: seed.outputIndex },
      quantity,
    );
    const recipient = toAddress ?? (await this.wallet.getChangeAddress());
    const built = await this.builder.build(
      [
        spend.pubKey({ utxo: seed, label: "seed" }),
        mint.plutus({
          script: { code: scripts.script, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([]) },
          assets: { [scripts.tokenNameHex]: quantity },
          label: "mint",
        }),
        output({
          address: recipient,
          value: { lovelace: MIN_ADA, [scripts.unit]: quantity },
          label: "mintOutput",
        }),
      ],
      { payer: this.wallet },
    );
    return { built, policyId: scripts.policyId, unit: scripts.unit };
  }
}
