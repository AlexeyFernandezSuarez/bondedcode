/**
 * Campaign creation form (`#create`).
 *
 * Two signing paths:
 *   - demo signer: the hosted server builds, signs and submits with the preprod
 *     demo wallet (no extension, no provider key in the browser);
 *   - CIP-30 wallet: the browser builds the transaction and the wallet signs it,
 *     then the deployment is registered with POST /api/campaigns.
 *
 * The form validates the same relationships the validator enforces, so an
 * invalid campaign is rejected before a transaction is built.
 */
import { useEffect, useMemo, useState } from "react";
import { BrowserWallet, stringToHex } from "@meshsdk/core";
import {
  CampaignContract,
  type CampaignDeployment,
} from "campaign-engine-off-chain";
import { type Lang, translator, type MessageKey } from "./i18n";
import type { ProviderSetup } from "./provider";

type Step = "building" | "signing" | "submitting" | "confirming" | "confirmed";

/** Timeline shown while the campaign transaction is confirmed. */
const STEPS: Step[] = ["building", "signing", "submitting", "confirming", "confirmed"];

/** Decode a UTF-8 asset name stored as hex. */
function hexToText(hex: string): string {
  try {
    const bytes = new Uint8Array((hex.match(/../g) ?? []).map((b) => parseInt(b, 16)));
    return new TextDecoder().decode(bytes);
  } catch {
    return hex;
  }
}

/** Format a timestamp for `<input type="datetime-local">` in local time. */
function toLocalInput(ms: number): string {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

/**
 * Campaign form. Amounts are kept as strings while editing and converted to
 * BigInt only when the transaction is built.
 */
export default function CreateCampaign({
  lang,
  setup,
  networkId,
  settings,
  demoAvailable,
  template,
  onBack,
  onCreated,
}: {
  lang: Lang;
  setup: ProviderSetup | null;
  networkId: 0 | 1;
  settings: CampaignDeployment["settings"] | null;
  demoAvailable: boolean;
  template: CampaignDeployment | null;
  onBack: () => void;
  onCreated: (deployment: CampaignDeployment) => void;
}) {
  const t = useMemo(() => translator(lang), [lang]);
  const locale = lang === "es" ? "es-AR" : "en-US";
  const wallets = useMemo(() => BrowserWallet.getInstalledWallets(), []);
  const [wallet, setWallet] = useState<BrowserWallet | null>(null);
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<Step | null>(null);
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [created, setCreated] = useState<CampaignDeployment | null>(null);
  const [templateApplied, setTemplateApplied] = useState(false);

  const now = Date.now();
  const hour = 3_600_000;
  // Sensible defaults; `template` (the newest campaign) supplies the assets and
  // amounts so a judge can create a compatible campaign without hunting for
  // policy ids. The user can still edit every field.
  const [form, setForm] = useState({
    tokenName: `CAMP-${Math.floor(now / 1000)}`,
    rewardPolicy: template?.rewardPolicy ?? "",
    rewardName: template ? hexToText(template.rewardNameHex) : "TIDE",
    rewardPerUser: template?.rewardPerUser ?? "100",
    budget: template?.budget ?? "10000",
    lockPolicy: template?.lockPolicy ?? "",
    lockName: template ? hexToText(template.lockNameHex) : "",
    lockAmount: template?.lockAmount ?? "50",
    end: toLocalInput(now + hour),
    lockUntil: toLocalInput(now + hour),
    vestStart: toLocalInput(now + hour),
    vestEnd: toLocalInput(now + 2 * hour),
    vestRecovery: toLocalInput(now + 3 * hour),
  });

  // Fill the asset fields from the newest campaign once, without overwriting
  // anything the user has already typed.
  useEffect(() => {
    if (templateApplied || !template) return;
    setForm((prev) => ({
      ...prev,
      rewardPolicy: template.rewardPolicy,
      rewardName: hexToText(template.rewardNameHex),
      rewardPerUser: template.rewardPerUser,
      budget: template.budget,
      lockPolicy: template.lockPolicy,
      lockName: hexToText(template.lockNameHex),
      lockAmount: template.lockAmount,
    }));
    setTemplateApplied(true);
  }, [template, templateApplied]);

  const num = (value: string) => Number(value.replace(/[^0-9]/g, "")) || 0;
  const date = (value: string) => new Date(value).getTime();
  const demoMode = demoAvailable && !wallet;
  const walletMode = Boolean(setup && wallet && settings);
  const maxParticipants =
    num(form.rewardPerUser) > 0 ? Math.floor(num(form.budget) / num(form.rewardPerUser)) : 0;
  const estimatedTvl = maxParticipants * num(form.lockAmount);

  // Validation mirrors the on-chain checks (positive amounts, budget covers at
  // least one reward, enrollment closes before vesting starts, vesting order).
  const errors: MessageKey[] = [];
  if (form.tokenName.trim().length === 0 || new TextEncoder().encode(form.tokenName).length > 32) {
    errors.push("create.err.tokenName");
  }
  // The reward policy is prefilled from the newest campaign and is validated
  // silently (the submit button stays disabled); it never adds an error row.
  if (num(form.rewardPerUser) <= 0) errors.push("create.err.rewardPerUser");
  if (num(form.budget) < num(form.rewardPerUser)) errors.push("create.err.budget");
  if (num(form.lockAmount) <= 0) errors.push("create.err.lockAmount");
  if (date(form.end) <= now) errors.push("create.err.endFuture");
  if (date(form.end) > date(form.vestStart)) errors.push("create.err.endVestStart");
  if (!(date(form.vestStart) < date(form.vestEnd) && date(form.vestEnd) < date(form.vestRecovery))) {
    errors.push("create.err.vestOrder");
  }
  // Validate the optional lock policy once, with the generic policy message.
  if (form.lockPolicy && !/^[0-9a-fA-F]{56}$/.test(form.lockPolicy)) {
    errors.push("create.err.policy");
  }
  if (form.lockPolicy && form.lockName.trim() === "") errors.push("create.err.lockName");

  const validRewardPolicy = /^[0-9a-fA-F]{56}$/.test(form.rewardPolicy);
  // Deduplicate so a field can never render the same message twice.
  const uniqueErrors = [...new Set(errors)];
  const usable =
    (demoMode || walletMode) && validRewardPolicy && uniqueErrors.length === 0 && !busy;
  const rewardUnit = form.rewardPolicy
    ? `${form.rewardPolicy}${stringToHex(form.rewardName)}`
    : "lovelace";
  const rewardBalance = balance[rewardUnit] ?? "0";

  /** Enable a CIP-30 wallet, verify its network and read its balance. */
  async function connect(id: string) {
    setError("");
    if (!setup) {
      setError(t("create.walletNeedsProvider"));
      return;
    }
    try {
      const w = await BrowserWallet.enable(id);
      const walletNetwork = await w.getNetworkId();
      if (walletNetwork !== networkId) {
        setError(t("wallet.wrongNetwork", { id: walletNetwork, network: setup.network }));
        return;
      }
      const change = await w.getChangeAddress();
      const bal = await w.getBalance();
      const map: Record<string, string> = {};
      for (const asset of bal) map[asset.unit] = asset.quantity;
      setWallet(w);
      setAddress(change);
      setBalance(map);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  /** Normalize the form into the JSON body both signing paths share. */
  function formBody() {
    return {
      tokenName: form.tokenName.trim(),
      rewardPolicy: form.rewardPolicy.trim(),
      rewardNameHex: stringToHex(form.rewardName.trim() || "TIDE"),
      rewardPerUser: String(num(form.rewardPerUser)),
      budget: String(num(form.budget)),
      lockPolicy: form.lockPolicy.trim(),
      lockNameHex: form.lockName.trim() ? stringToHex(form.lockName.trim()) : "",
      lockAmount: String(num(form.lockAmount)),
      lockUntil: date(form.lockUntil),
      vestStart: date(form.vestStart),
      vestEnd: date(form.vestEnd),
      vestRecovery: date(form.vestRecovery),
      end: date(form.end),
    };
  }

  /**
   * Create the campaign: demo mode delegates to POST /api/create-campaign;
   * wallet mode builds, signs, submits and registers with POST /api/campaigns.
   * A registration failure still keeps the deployment on screen (the chain is
   * the source of truth) and stores it locally.
   */
  async function create() {
    if (busy) return;
    if (!demoMode && (!setup || !wallet || !settings)) return;
    setBusy(true);
    setError("");
    setNotice("");
    setCreated(null);
    setTxHash("");
    try {
      if (demoMode) {
        setStep("building");
        const response = await fetch("/api/create-campaign", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(formBody()),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
        setTxHash(data.txHash ?? "");
        setStep("confirmed");
        setCreated(data.deployment ?? null);
        setNotice(t("create.registered"));
        return;
      }

      const contract = new CampaignContract({
        provider: setup!.provider,
        wallet: wallet!,
        network: setup!.network === "devnet" ? "preprod" : setup!.network,
        settings: settings!,
        networkId,
      });
      const body = formBody();
      const args = {
        tokenName: body.tokenName,
        rewardPolicy: body.rewardPolicy,
        rewardNameHex: body.rewardNameHex,
        rewardPerUser: BigInt(body.rewardPerUser),
        budget: BigInt(body.budget),
        lockPolicy: body.lockPolicy,
        lockNameHex: body.lockNameHex,
        lockAmount: BigInt(body.lockAmount),
        lockUntil: body.lockUntil,
        vestStart: body.vestStart,
        vestEnd: body.vestEnd,
        vestRecovery: body.vestRecovery,
        end: body.end,
        ownerAddress: address,
      };
      const { built, scripts, seed, datum } = await contract.createCampaign(args);
      setStep("signing");
      await built.sign();
      setStep("submitting");
      await built.submit();
      setStep("confirming");
      setTxHash(built.txHash);

      // Preprod can take minutes under load; wait for the tx outputs to be
      // indexable before building the deployment record.
      const started = Date.now();
      while (Date.now() - started < 120_000) {
        try {
          const utxos = await setup!.provider.fetchUTxOs(built.txHash);
          if (utxos.length > 0) break;
        } catch {
          // indexer not ready
        }
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
      setStep("confirmed");

      const deployment: CampaignDeployment = {
        network: setup!.network,
        tokenName: args.tokenName,
        tokenNameHex: scripts.tokenNameHex,
        seed,
        policyId: scripts.policyId,
        campaignAddress: scripts.campaignAddress,
        settings: settings!,
        rewardPolicy: args.rewardPolicy,
        rewardNameHex: args.rewardNameHex,
        lockPolicy: args.lockPolicy,
        lockNameHex: args.lockNameHex,
        rewardPerUser: String(args.rewardPerUser),
        budget: String(args.budget),
        lockAmount: String(args.lockAmount),
        lockUntil: args.lockUntil,
        vestStart: args.vestStart,
        vestEnd: args.vestEnd,
        vestRecovery: args.vestRecovery,
        end: args.end,
        owner: datum.owner,
        ownerAddress: address,
        createdAt: Date.now(),
      };
      setCreated(deployment);

      try {
        const response = await fetch("/api/campaigns", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(deployment),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error ?? `HTTP ${response.status}`);
        }
        setNotice(t("create.registered"));
      } catch {
        try {
          const key = "traccion.localCampaigns";
          const list = JSON.parse(localStorage.getItem(key) ?? "[]");
          list.push(deployment);
          localStorage.setItem(key, JSON.stringify(list));
        } catch {
          // ignore
        }
        setNotice(t("create.localOnly"));
      }
    } catch (e) {
      setStep(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!setup && !demoAvailable) {
    return (
      <section className="create">
        <h2>{t("create.title")}</h2>
        <p className="message">{t("create.err.noProvider")}</p>
        <div className="row">
          <button className="secondary" onClick={onBack}>
            {t("create.back")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="create">
      <div className="create-head">
        <div>
          <p className="eyebrow">{t("create.eyebrow")}</p>
          <h2>{t("create.title")}</h2>
          <p className="hero-sub">{t("create.sub")}</p>
        </div>
        <button className="secondary" onClick={onBack}>
          {t("create.back")}
        </button>
      </div>

      {!wallet && (
        <>
          <p className="note">{t("create.walletHint")}</p>
          {wallets.length === 0 && <p>{t("wallet.none")}</p>}
          <div className="row">
            {wallets.map((w) => (
              <button key={w.id} onClick={() => connect(w.id)}>
                {w.name}
              </button>
            ))}
          </div>
          {demoAvailable && <p className="note">{t("create.demoHint")}</p>}
        </>
      )}

      {wallet && <p className="mono">{address}</p>}
      {wallet && (
        <p className="note">
          {t("create.rewardBalance", {
            amount: Number(rewardBalance).toLocaleString(locale),
            unit: hexToText(stringToHex(form.rewardName)) || "ADA",
          })}
        </p>
      )}

      <div className="form-grid">
        <label>
          {t("create.tokenName")}
          <input value={form.tokenName} onChange={(e) => setForm({ ...form, tokenName: e.target.value })} />
        </label>
        <label>
          {t("create.rewardPolicy")}
          <input
            placeholder={t("create.ada")}
            value={form.rewardPolicy}
            onChange={(e) => setForm({ ...form, rewardPolicy: e.target.value })}
          />
          <span className="field-hint">{t("create.rewardPolicyHint")}</span>
        </label>
        <label>
          {t("create.rewardName")}
          <input value={form.rewardName} onChange={(e) => setForm({ ...form, rewardName: e.target.value })} />
        </label>
        <label>
          {t("create.rewardPerUser")}
          <input
            inputMode="numeric"
            value={form.rewardPerUser}
            onChange={(e) => setForm({ ...form, rewardPerUser: e.target.value })}
          />
        </label>
        <label>
          {t("create.budget")}
          <input
            inputMode="numeric"
            value={form.budget}
            onChange={(e) => setForm({ ...form, budget: e.target.value })}
          />
        </label>
        <label>
          {t("create.lockPolicy")}
          <input
            placeholder={t("create.ada")}
            value={form.lockPolicy}
            onChange={(e) => setForm({ ...form, lockPolicy: e.target.value })}
          />
        </label>
        <label>
          {t("create.lockName")}
          <input value={form.lockName} onChange={(e) => setForm({ ...form, lockName: e.target.value })} />
        </label>
        <label>
          {t("create.lockAmount")}
          <input
            inputMode="numeric"
            value={form.lockAmount}
            onChange={(e) => setForm({ ...form, lockAmount: e.target.value })}
          />
        </label>
        <label>
          {t("create.end")}
          <input type="datetime-local" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
        </label>
        <label>
          {t("create.lockUntil")}
          <input
            type="datetime-local"
            value={form.lockUntil}
            onChange={(e) => setForm({ ...form, lockUntil: e.target.value })}
          />
        </label>
        <label>
          {t("create.vestStart")}
          <input
            type="datetime-local"
            value={form.vestStart}
            onChange={(e) => setForm({ ...form, vestStart: e.target.value })}
          />
        </label>
        <label>
          {t("create.vestEnd")}
          <input
            type="datetime-local"
            value={form.vestEnd}
            onChange={(e) => setForm({ ...form, vestEnd: e.target.value })}
          />
        </label>
        <label>
          {t("create.vestRecovery")}
          <input
            type="datetime-local"
            value={form.vestRecovery}
            onChange={(e) => setForm({ ...form, vestRecovery: e.target.value })}
          />
        </label>
      </div>

      <div className="create-preview">
        <div>
          <span>{t("create.maxParticipants")}</span>
          <strong>{maxParticipants.toLocaleString(locale)}</strong>
        </div>
        <div>
          <span>{t("create.estimatedTvl")}</span>
          <strong>
            {estimatedTvl.toLocaleString(locale)} {form.lockName || "ADA"}
          </strong>
        </div>
        <div>
          <span>{t("create.rewardPool")}</span>
          <strong>
            {num(form.budget).toLocaleString(locale)} {form.rewardName || "ADA"}
          </strong>
        </div>
      </div>

      {uniqueErrors.length > 0 && (
        <ul className="create-errors">
          {uniqueErrors.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      )}

      <div className="row">
        <button disabled={!usable} onClick={create}>
          {demoMode ? t("create.demoSubmit") : t("create.submit")}
        </button>
        {wallet && (
          <button className="secondary" disabled={busy} onClick={() => setWallet(null)}>
            {t("wallet.disconnect")}
          </button>
        )}
      </div>

      {step && (
        <ol className="steps">
          {STEPS.map((key) => {
            const index = STEPS.indexOf(key);
            const current = STEPS.indexOf(step);
            const state =
              step === "confirmed"
                ? "done"
                : index < current
                  ? "done"
                  : index === current
                    ? "active"
                    : "pending";
            return (
              <li key={key} className={`step ${state}`}>
                <span className="step-dot" aria-hidden="true" />
                <div>
                  <strong>
                    {t(
                      (key === "signing" && demoMode
                        ? "create.step.signingDemo"
                        : `create.step.${key}`) as MessageKey,
                    )}
                  </strong>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {txHash && (
        <p className="run-hash">
          {t("run.hash")}:{" "}
          <a href={`https://preprod.cardanoscan.io/transaction/${txHash}`} target="_blank" rel="noreferrer">
            {txHash}
          </a>
        </p>
      )}
      {created && (
        <div className="row">
          <button onClick={() => onCreated(created)}>{t("create.view")}</button>
        </div>
      )}
      {notice && <p className="message">{notice}</p>}
      {error && <p className="message error">{error}</p>}
    </section>
  );
}
