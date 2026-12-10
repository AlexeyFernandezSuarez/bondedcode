import { useEffect, useMemo, useState } from "react";
import { BrowserWallet, resolvePaymentKeyHash, type TxWallet } from "@meshsdk/core";
import {
  CampaignContract,
  type CampaignDeployment,
  type CampaignView,
} from "campaign-engine-off-chain";
import { createProvider, type NetworkName } from "./provider";
import {
  detectLang,
  LOCALE,
  saveLang,
  translateError,
  translator,
  type Lang,
  type MessageKey,
} from "./i18n";

const NETWORK_ID: Record<NetworkName, 0 | 1> = {
  devnet: 0,
  preview: 0,
  preprod: 0,
  mainnet: 1,
};

function hexToText(hex: string): string {
  try {
    const bytes = new Uint8Array(
      (hex.match(/../g) ?? []).map((byte) => parseInt(byte, 16)),
    );
    return new TextDecoder().decode(bytes);
  } catch {
    return hex;
  }
}

export default function App() {
  const [{ provider, network, label }] = useState(() => createProvider());
  const [lang, setLang] = useState<Lang>(() => detectLang());
  const [wallet, setWallet] = useState<BrowserWallet | null>(null);
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("0");
  const [campaigns, setCampaigns] = useState<CampaignDeployment[]>([]);
  const [views, setViews] = useState<Record<string, CampaignView>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [loadError, setLoadError] = useState("");
  const [demo, setDemo] = useState(false);
  const [demoAvailable, setDemoAvailable] = useState(false);

  const wallets = useMemo(() => BrowserWallet.getInstalledWallets(), []);
  const networkId = NETWORK_ID[network] ?? 0;
  const t = useMemo(() => translator(lang), [lang]);
  const locale = LOCALE[lang];

  const fmtAmount = (value: bigint, unit: string) =>
    `${value.toLocaleString(locale)} ${unit}`;
  const fmtDate = (ms: number) => new Date(ms).toLocaleString(locale);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t("app.documentTitle");
  }, [lang, t]);

  useEffect(() => {
    fetch("./campaigns.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setCampaigns(Array.isArray(data) ? data : data ? [data] : []))
      .catch((e) => setLoadError(String(e)));
  }, []);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setDemoAvailable(Boolean(data?.ok)))
      .catch(() => setDemoAvailable(false));
  }, []);

  useEffect(() => {
    if (!wallet) return;
    void (async () => {
      setAddress(await wallet.getChangeAddress());
      const bal = await wallet.getBalance();
      setBalance(bal.find((a) => a.unit === "lovelace")?.quantity ?? "0");
    })();
  }, [wallet]);

  useEffect(() => {
    if (campaigns.length === 0) return;
    void refreshViews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaigns]);

  function changeLang(next: Lang) {
    saveLang(next);
    setLang(next);
  }

  async function refreshViews() {
    // `status` only reads the chain: a read-only dashboard works before a
    // CIP-30 wallet is connected. The actions still require a real wallet.
    const readOnly = (wallet ?? {}) as unknown as TxWallet;
    const next: Record<string, CampaignView> = {};
    for (const deployment of campaigns) {
      try {
        const contract = new CampaignContract({
          provider,
          wallet: readOnly,
          network: network === "devnet" ? "preprod" : network,
          settings: deployment.settings,
          networkId,
        });
        next[deployment.policyId] = await contract.status(deployment);
      } catch (e) {
        console.error("status failed", deployment.tokenName, e);
      }
    }
    setViews(next);
  }

  async function connect(id: string) {
    setMsg("");
    try {
      const w = await BrowserWallet.enable(id);
      const walletNetwork = await w.getNetworkId();
      if (walletNetwork !== networkId) {
        setMsg(
          t("wallet.wrongNetwork", {
            id: walletNetwork,
            network,
          }),
        );
        return;
      }
      setDemo(false);
      setWallet(w);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function act(
    kind: "enroll" | "claim" | "unlock" | "close",
    deployment: CampaignDeployment,
  ) {
    if (demo) {
      setBusy(true);
      setMsg("");
      try {
        const response = await fetch(`/api/${kind}`, { method: "POST" });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
        setMsg(
          t("message.tx", {
            kind: t(`action.${kind}` as MessageKey),
            hash: data.txHash,
          }),
        );
        await refreshViews();
      } catch (e) {
        setMsg(translateError(e instanceof Error ? e.message : String(e), lang));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!wallet) return;
    setBusy(true);
    setMsg("");
    try {
      const contract = new CampaignContract({
        provider,
        wallet,
        network: network === "devnet" ? "preprod" : network,
        settings: deployment.settings,
        networkId,
      });
      const built =
        kind === "enroll"
          ? await contract.enroll(deployment)
          : kind === "claim"
            ? await contract.claim(deployment)
            : kind === "unlock"
              ? await contract.unlock(deployment)
              : await contract.close(deployment);
      await built.sign();
      await built.submit();
      setMsg(
        t("message.tx", {
          kind: t(`action.${kind}` as MessageKey),
          hash: built.txHash,
        }),
      );
      await refreshViews();
    } catch (e) {
      setMsg(translateError(e instanceof Error ? e.message : String(e), lang));
    } finally {
      setBusy(false);
    }
  }

  const ownerHash = address ? resolvePaymentKeyHash(address) : "";
  const active = campaigns
    .map((deployment) => ({ deployment, view: views[deployment.policyId] }))
    .filter(
      (item): item is { deployment: CampaignDeployment; view: CampaignView } =>
        Boolean(item.view),
    );

  return (
    <main>
      <header>
        <div className="brand">
          <h1>{t("app.title")}</h1>
          <p className="subtitle">{t("app.subtitle")}</p>
        </div>
        <div className="header-right">
          <span className="badge">{demo ? t("demo.badge") : label}</span>
          <div className="lang-switch" role="group" aria-label={t("nav.language")}>
            {(["es", "en"] as const).map((code) => (
              <button
                key={code}
                className={lang === code ? "active" : ""}
                onClick={() => changeLang(code)}
                aria-pressed={lang === code}
                title={code.toUpperCase()}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      {msg && <p className="message">{msg}</p>}
      {loadError && <p className="message">{loadError}</p>}

      {!wallet ? (
        <section>
          <h2>{t("wallet.connect")}</h2>
          {wallets.length === 0 && <p>{t("wallet.none")}</p>}
          <div className="row">
            {wallets.map((w) => (
              <button key={w.id} onClick={() => connect(w.id)}>
                {w.name}
              </button>
            ))}
          </div>
          {demoAvailable && !demo && (
            <div className="row">
              <button
                className="secondary"
                onClick={() => {
                  setDemo(true);
                  setMsg(t("wallet.demoStarted"));
                }}
              >
                {t("wallet.demo")}
              </button>
            </div>
          )}
          {demo && <p className="message">{t("wallet.demoActive")}</p>}
          {!demoAvailable && <p className="meta">{t("wallet.devHint")}</p>}
        </section>
      ) : (
        <section className="wallet">
          <p className="wallet-label">{t("wallet.address")}</p>
          <p className="mono">{address}</p>
          <p>
            {t("wallet.balance")}:{" "}
            <strong>{(Number(balance) / 1_000_000).toFixed(2)} ADA</strong>
          </p>
          <div className="row">
            <button className="secondary" onClick={() => setWallet(null)}>
              {t("wallet.disconnect")}
            </button>
          </div>
        </section>
      )}

      {campaigns.length === 0 && (
        <section>
          <h2>{t("campaign.none")}</h2>
          <p>{t("campaign.noneHint")}</p>
          <pre>{`just -f off-chain/Justfile campaign "create --reward-policy <id> --reward-name TIDE ..."`}</pre>
        </section>
      )}

      {active.map(({ deployment, view }) => {
        const reward = hexToText(deployment.rewardNameHex);
        const lock = deployment.lockPolicy ? hexToText(deployment.lockNameHex) : "ADA";
        const isOwner =
          !demo &&
          deployment.owner.kind === "key" &&
          deployment.owner.hash === ownerHash;
        return (
          <section key={deployment.policyId} className="campaign">
            <div className="campaign-head">
              <h2>{deployment.tokenName}</h2>
              <span className="tag">
                {t("campaign.participants", {
                  n: view.campaign.participants.toLocaleString(locale),
                })}
              </span>
            </div>

            <div className="metrics">
              <div>
                <span>{t("metrics.tvl")}</span>
                <strong>{fmtAmount(view.tvl, lock)}</strong>
              </div>
              <div>
                <span>{t("metrics.allocated")}</span>
                <strong>{fmtAmount(view.allocated, reward)}</strong>
              </div>
              <div>
                <span>{t("metrics.vesting")}</span>
                <strong>{fmtAmount(view.remaining, reward)}</strong>
              </div>
              <div>
                <span>{t("metrics.claimed")}</span>
                <strong>{fmtAmount(view.claimed, reward)}</strong>
              </div>
              <div>
                <span>{t("metrics.cost")}</span>
                <strong>
                  {(Number(view.costPerTvl) / 1_000_000).toLocaleString(locale, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  {reward}/{lock}
                </strong>
              </div>
              <div>
                <span>{t("metrics.budget")}</span>
                <strong>{fmtAmount(view.campaign.budget, reward)}</strong>
              </div>
            </div>

            <p className="meta">
              {t("campaign.lock")} {fmtAmount(view.campaign.lockAmount, lock)}{" "}
              {t("campaign.until")} {fmtDate(view.campaign.lockUntil)} ·{" "}
              {t("campaign.vesting")} {fmtDate(view.campaign.vestStart)} →{" "}
              {fmtDate(view.campaign.vestEnd)} · {t("campaign.close")}{" "}
              {fmtDate(view.campaign.end)}
            </p>

            <div className="row">
              <button
                disabled={busy || (!wallet && !demo)}
                onClick={() => act("enroll", deployment)}
              >
                {t("action.enroll")}
              </button>
              <button
                disabled={busy || (!wallet && !demo)}
                onClick={() => act("claim", deployment)}
              >
                {t("action.claim")}
              </button>
              <button
                disabled={busy || (!wallet && !demo)}
                onClick={() => act("unlock", deployment)}
              >
                {t("action.unlock")}
              </button>
              {isOwner && (
                <button
                  disabled={busy || !wallet}
                  onClick={() => act("close", deployment)}
                >
                  {t("action.close")}
                </button>
              )}
            </div>
          </section>
        );
      })}
    </main>
  );
}
