import { useEffect, useMemo, useState } from "react";
import { BrowserWallet, resolvePaymentKeyHash, type TxWallet } from "@meshsdk/core";
import {
  CampaignContract,
  type CampaignDeployment,
  type CampaignView,
} from "campaign-engine-off-chain";
import { tryCreateProvider, type NetworkName } from "./provider";
import Protocols from "./Protocols";
import CreateCampaign from "./CreateCampaign";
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

type ActionKind = "enroll" | "claim" | "unlock" | "close";
type StepKey = "building" | "signing" | "submitting" | "confirming" | "confirmed";
type StepState = "pending" | "active" | "done" | "error";

type RunStep = {
  key: StepKey;
  label: string;
  detail: string;
  state: StepState;
  note?: string;
};

type ActionRun = {
  kind: ActionKind;
  policyId: string;
  demo: boolean;
  steps: RunStep[];
  txHash?: string;
  error?: string;
  provider?: string;
};

const STEP_ORDER: StepKey[] = [
  "building",
  "signing",
  "submitting",
  "confirming",
  "confirmed",
];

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

function makeRun(
  kind: ActionKind,
  policyId: string,
  demo: boolean,
  t: ReturnType<typeof translator>,
): ActionRun {
  return {
    kind,
    policyId,
    demo,
    steps: [
      {
        key: "building",
        label: t("step.building"),
        detail: t("step.detail.building"),
        state: "active",
      },
      {
        key: "signing",
        label: demo ? t("step.signing") : t("step.signingWallet"),
        detail: demo ? t("step.detail.signing") : t("step.detail.signingWallet"),
        state: "pending",
      },
      {
        key: "submitting",
        label: t("step.submitting"),
        detail: t("step.detail.submitting"),
        state: "pending",
      },
      {
        key: "confirming",
        label: t("step.confirming"),
        detail: t("step.detail.confirming"),
        state: "pending",
      },
      {
        key: "confirmed",
        label: t("step.confirmed"),
        detail: t("step.detail.confirmed"),
        state: "pending",
      },
    ],
  };
}

function reviveView(raw: any): CampaignView {
  const campaign = raw?.campaign ?? {};
  return {
    ...raw,
    tvl: BigInt(raw?.tvl ?? 0),
    allocated: BigInt(raw?.allocated ?? 0),
    remaining: BigInt(raw?.remaining ?? 0),
    claimed: BigInt(raw?.claimed ?? 0),
    costPerTvl: BigInt(raw?.costPerTvl ?? 0),
    campaign: {
      ...campaign,
      rewardPerUser: BigInt(campaign.rewardPerUser ?? 0),
      budget: BigInt(campaign.budget ?? 0),
      allocated: BigInt(campaign.allocated ?? 0),
      participants: BigInt(campaign.participants ?? 0),
      lockAmount: BigInt(campaign.lockAmount ?? 0),
    },
  } as CampaignView;
}

function applyJob(
  run: ActionRun,
  job: any,
  lang: Lang,
  t: ReturnType<typeof translator>,
): ActionRun {
  const current =
    job.status === "queued"
      ? 0
      : job.status === "error"
        ? STEP_ORDER.indexOf(job.step)
        : STEP_ORDER.indexOf(job.status);

  const steps = run.steps.map((step, index) => {
    let state: StepState = "pending";
    if (job.status === "confirmed") state = "done";
    else if (job.status === "error")
      state = index < current ? "done" : index === current ? "error" : "pending";
    else if (index < current) state = "done";
    else if (index === current) state = "active";

    const note =
      index === current && job.note
        ? t(`step.note.${job.note}` as MessageKey)
        : undefined;
    return { ...step, state, note };
  });

  return {
    ...run,
    steps,
    txHash: job.txHash ?? run.txHash,
    provider: job.provider ?? run.provider,
    error:
      job.status === "error"
        ? translateError(job.error ?? job.detail ?? "", lang)
        : run.error,
  };
}

function ActionTimeline({
  run,
  t,
  onDismiss,
}: {
  run: ActionRun;
  t: ReturnType<typeof translator>;
  onDismiss: () => void;
}) {
  const explorer = run.txHash
    ? `https://preprod.cardanoscan.io/transaction/${run.txHash}`
    : "";
  return (
    <div className="run">
      <div className="run-head">
        <strong>
          {t("run.title", { kind: t(`action.${run.kind}` as MessageKey) })}
        </strong>
        {run.provider && (
          <span className="run-provider">
            {t("run.provider", { provider: run.provider })}
          </span>
        )}
        <button className="secondary" onClick={onDismiss}>
          {t("run.dismiss")}
        </button>
      </div>
      <ol className="steps">
        {run.steps.map((step) => (
          <li key={step.key} className={`step ${step.state}`}>
            <span className="step-dot" aria-hidden="true" />
            <div>
              <strong>{step.label}</strong>
              <p>{step.detail}</p>
              {step.note && <p className="step-note">{step.note}</p>}
            </div>
          </li>
        ))}
      </ol>
      {run.txHash && (
        <p className="run-hash">
          {t("run.hash")}:{" "}
          <a href={explorer} target="_blank" rel="noreferrer">
            {run.txHash}
          </a>{" "}
          ·{" "}
          <a href={explorer} target="_blank" rel="noreferrer">
            {t("run.explorer")}
          </a>
        </p>
      )}
      {run.error && <p className="message error">{run.error}</p>}
    </div>
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// CampaignView holds BigInt amounts; plain JSON.stringify would throw.
const short = (value: string, head = 10, tail = 6) =>
  value.length <= head + tail + 1
    ? value
    : `${value.slice(0, head)}…${value.slice(-tail)}`;

const serializeViews = (views: Record<string, CampaignView>) =>
  JSON.stringify(views, (_key, value) =>
    typeof value === "bigint" ? value.toString() : value,
  );


export default function App() {
  const [providerSetup] = useState(() => tryCreateProvider());
  const provider = providerSetup?.provider ?? null;
  const network: NetworkName = providerSetup?.network ?? "preprod";
  const [lang, setLang] = useState<Lang>(() => {
    // `?lang=en` / `?lang=es` pins the language (shared links, screenshots).
    const pinned = new URLSearchParams(window.location.search).get("lang");
    return pinned === "en" || pinned === "es" ? pinned : detectLang();
  });
  const [wallet, setWallet] = useState<BrowserWallet | null>(null);
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("0");
  const [campaigns, setCampaigns] = useState<CampaignDeployment[]>([]);
  const [views, setViews] = useState<Record<string, CampaignView>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [loadError, setLoadError] = useState("");
  // `?demo=1` opens the dashboard already in demo mode (pitch links, screenshots).
  const [demo, setDemo] = useState(
    () => new URLSearchParams(window.location.search).get("demo") === "1",
  );
  // null = still checking /api/health; render the CTA meanwhile.
  const [demoAvailable, setDemoAvailable] = useState<boolean | null>(null);
  const [run, setRun] = useState<ActionRun | null>(null);
  // Drives the enabled/disabled state of the action buttons as time passes.
  const [now, setNow] = useState(() => Date.now());
  // The validator uses chain time; the demo API reports it. Keep the offset so
  // the UI does not enable an action the chain would reject (or vice versa).
  const [clockOffset, setClockOffset] = useState(0);
  const [page, setPage] = useState<"dashboard" | "protocols" | "create">(() => {
    const hash = window.location.hash;
    return hash === "#protocols" ? "protocols" : hash === "#create" ? "create" : "dashboard";
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onHash = () => {
      const hash = window.location.hash;
      setPage(hash === "#protocols" ? "protocols" : hash === "#create" ? "create" : "dashboard");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const wallets = useMemo(() => BrowserWallet.getInstalledWallets(), []);
  const networkId = NETWORK_ID[network] ?? 0;
  const t = useMemo(() => translator(lang), [lang]);
  const label = providerSetup?.label ?? "preprod";
  const locale = LOCALE[lang];

  const fmtAmount = (value: bigint, unit: string) =>
    `${value.toLocaleString(locale)} ${unit}`;
  // Explicit 24-hour clock: some locales (es-AR) default to 12-hour without
  // an AM/PM marker, which reads as the wrong time.
  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleString(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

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

  // Judges should never see a "connect wallet" wall: when the demo server is
  // available and the browser has no CIP-30 wallet, start in demo mode.
  useEffect(() => {
    if (demoAvailable === true && !wallet && !demo && wallets.length === 0) {
      setDemo(true);
    }
  }, [demoAvailable, wallet, demo, wallets.length]);

  useEffect(() => {
    if (!wallet) return;
    void (async () => {
      setAddress(await wallet.getChangeAddress());
      const bal = await wallet.getBalance();
      setBalance(bal.find((a) => a.unit === "lovelace")?.quantity ?? "0");
    })();
  }, [wallet]);

  // Demo mode: the server owns this browser's throwaway preprod credential.
  // Show its address (never the mnemonic) so the demo is verifiable.
  useEffect(() => {
    if (!demo || wallet) return;
    let cancelled = false;
    fetch("/api/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && typeof data?.address === "string") setAddress(data.address);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [demo, wallet]);

  useEffect(() => {
    if (campaigns.length === 0) return;
    void refreshViews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaigns, demoAvailable, demo]);

  function goDashboard() {
    setPage("dashboard");
    window.location.hash = "#campaigns";
    window.setTimeout(
      () => document.getElementById("campaigns")?.scrollIntoView({ behavior: "smooth" }),
      50,
    );
  }

  function changeLang(next: Lang) {
    saveLang(next);
    setLang(next);
  }

  async function refreshViews(): Promise<Record<string, CampaignView>> {
    if (demoAvailable || demo) {
      try {
        const response = await fetch("/api/status");
        if (response.ok) {
          const data = await response.json();
          if (typeof data?.now === "number") {
            setClockOffset(data.now - Date.now());
          }
          const next: Record<string, CampaignView> = {};
          for (const item of data?.campaigns ?? []) {
            if (item?.policyId && item?.view) {
              next[item.policyId] = reviveView(item.view);
            }
          }
          if (Object.keys(next).length === 0 && data?.policyId && data?.view) {
            next[data.policyId] = reviveView(data.view);
          }
          if (Object.keys(next).length > 0) {
            setViews(next);
            return next;
          }
        }
      } catch {
        // fall through to the browser provider
      }
    }

    // `status` only reads the chain: a read-only dashboard works before a
    // CIP-30 wallet is connected. The actions still require a real wallet.
    if (!provider) {
      setViews({});
      return {};
    }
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
    return next;
  }

  // The indexer can lag a few seconds behind the block. After a confirmed
  // transaction, poll until the numbers actually change instead of showing the
  // pre-transaction state next to "Confirmed".
  async function refreshUntilChanged(before: string) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const next = await refreshViews();
      if (serializeViews(next) !== before) return;
      await sleep(2_000);
    }
  }

  async function waitForTxHash(txHash: string): Promise<boolean> {
    if (!provider) return false;
    const started = Date.now();
    while (Date.now() - started < 180_000) {
      try {
        const utxos = await provider.fetchUTxOs(txHash);
        if (utxos.length > 0) return true;
      } catch {
        // indexer not ready or transient error; retry
      }
      await sleep(2_000);
    }
    return false;
  }

  async function pollJob(jobId: string) {
    const started = Date.now();
    // Preprod can take several minutes under load; the server keeps the job
    // alive and updates its tx hash while it waits.
    while (Date.now() - started < 900_000) {
      await sleep(1_000);
      try {
        const response = await fetch(`/api/jobs/${jobId}`);
        if (!response.ok) continue;
        const job = await response.json();
        setRun((prev) => (prev ? applyJob(prev, job, lang, t) : prev));
        if (job.status === "confirmed" || job.status === "error") return;
      } catch {
        // retry the poll
      }
    }
    setRun((prev) =>
      prev
        ? { ...prev, error: prev.txHash ? t("run.pending") : t("run.timeout") }
        : prev,
    );
  }

  async function connect(id: string) {
    setMsg("");
    if (!provider) {
      setMsg(t("wallet.noProvider"));
      return;
    }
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

  async function act(kind: ActionKind, deployment: CampaignDeployment) {
    const before = serializeViews(views);
    if (demo) {
      setBusy(true);
      setMsg("");
      setRun(makeRun(kind, deployment.policyId, true, t));
      try {
        const response = await fetch(`/api/${kind}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ policyId: deployment.policyId }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
        await pollJob(data.jobId);
        await refreshUntilChanged(before);
      } catch (e) {
        setRun((prev) =>
          prev
            ? {
                ...prev,
                error: translateError(
                  e instanceof Error ? e.message : String(e),
                  lang,
                ),
              }
            : prev,
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!wallet) return;
    if (!provider) {
      setMsg(t("wallet.noProvider"));
      return;
    }
    setBusy(true);
    setMsg("");
    setRun(makeRun(kind, deployment.policyId, false, t));
    const setStep = (key: StepKey, state: StepState) =>
      setRun((prev) =>
        prev
          ? {
              ...prev,
              steps: prev.steps.map((step) =>
                step.key === key ? { ...step, state } : step,
              ),
            }
          : prev,
      );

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
      setStep("building", "done");
      setStep("signing", "active");
      await built.sign();
      setStep("signing", "done");
      setStep("submitting", "active");
      await built.submit();
      setStep("submitting", "done");
      setStep("confirming", "active");
      setRun((prev) => (prev ? { ...prev, txHash: built.txHash } : prev));
      const confirmed = await waitForTxHash(built.txHash);
      setStep("confirming", "done");
      if (confirmed) {
        setStep("confirmed", "done");
      } else {
        setRun((prev) =>
          prev
            ? {
                ...prev,
                steps: prev.steps.map((step) =>
                  step.key === "confirmed"
                    ? { ...step, state: "active", detail: t("step.detail.timeout") }
                    : step,
                ),
              }
            : prev,
        );
      }
      await refreshUntilChanged(before);
    } catch (e) {
      setRun((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          steps: prev.steps.map((step) =>
            step.state === "active" ? { ...step, state: "error" } : step,
          ),
          error: translateError(e instanceof Error ? e.message : String(e), lang),
        };
      });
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

  // Aggregate only when every campaign uses the same assets (the demo set does).
  const totals = (() => {
    if (active.length === 0) return null;
    const rewardUnitOf = (d: CampaignDeployment) => hexToText(d.rewardNameHex);
    const lockUnitOf = (d: CampaignDeployment) =>
      d.lockPolicy ? hexToText(d.lockNameHex) : "ADA";
    const rewardUnit = rewardUnitOf(active[0].deployment);
    const lockUnit = lockUnitOf(active[0].deployment);
    const homogeneous = active.every(
      ({ deployment }) =>
        rewardUnitOf(deployment) === rewardUnit &&
        lockUnitOf(deployment) === lockUnit,
    );
    if (!homogeneous) return null;
    return {
      tvl: active.reduce((sum, item) => sum + item.view.tvl, 0n),
      allocated: active.reduce((sum, item) => sum + item.view.allocated, 0n),
      rewardUnit,
      lockUnit,
    };
  })();

  return (
    <main>
      <header>
        <div className="brand">
          <h1>{t("app.title")}</h1>
          <p className="subtitle">{t("app.subtitle")}</p>
        </div>
        <div className="header-right">
          <nav className="nav">
            <a
              href="#campaigns"
              className={page === "dashboard" ? "active" : ""}
              onClick={(event) => {
                event.preventDefault();
                goDashboard();
              }}
            >
              {t("nav.campaigns")}
            </a>
            <a
              href="#protocols"
              className={page === "protocols" ? "active" : ""}
              onClick={() => setPage("protocols")}
            >
              {t("nav.protocols")}
            </a>
            <a
              href="#create"
              className={page === "create" ? "active" : ""}
              onClick={() => setPage("create")}
            >
              {t("nav.create")}
            </a>
          </nav>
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

      {page === "protocols" ? (
        <Protocols
          lang={lang}
          onBack={goDashboard}
        />
      ) : page === "create" ? (
        <CreateCampaign
          key={campaigns[0]?.policyId ?? "no-template"}
          lang={lang}
          setup={providerSetup}
          networkId={networkId}
          settings={campaigns[0]?.settings ?? null}
          demoAvailable={demoAvailable === true}
          template={campaigns[0] ?? null}
          onBack={goDashboard}
          onCreated={(deployment) => {
            setCampaigns((prev) => [...prev, deployment]);
            void refreshViews();
            goDashboard();
          }}
        />
      ) : (
        <>
      <section className="hero">
        <p className="eyebrow">
          <span className="live-dot" aria-hidden="true" /> {t("hero.eyebrow")}
        </p>
        <h2 className="hero-title">{t("hero.title")}</h2>
        <p className="hero-sub">{t("hero.sub")}</p>

        {totals ? (
          <div className="hero-stats">
            <div>
              <strong>
                {active
                  .reduce((sum, item) => sum + item.view.campaign.participants, 0n)
                  .toLocaleString(locale)}
              </strong>
              <span>{t("stats.participants")}</span>
            </div>
            <div>
              <strong>{fmtAmount(totals.tvl, totals.lockUnit)}</strong>
              <span>{t("stats.tvl")}</span>
            </div>
            <div>
              <strong>{fmtAmount(totals.allocated, totals.rewardUnit)}</strong>
              <span>{t("stats.allocated")}</span>
            </div>
          </div>
        ) : campaigns.length > 0 ? (
          <div className="hero-stats skeleton" aria-hidden="true">
            <div>
              <strong>…</strong>
              <span>{t("stats.participants")}</span>
            </div>
            <div>
              <strong>…</strong>
              <span>{t("stats.tvl")}</span>
            </div>
            <div>
              <strong>…</strong>
              <span>{t("stats.allocated")}</span>
            </div>
          </div>
        ) : null}

        <div className="row hero-actions">
          {demoAvailable !== false && !demo && (
            <button
              onClick={() => {
                setDemo(true);
                setMsg("");
              }}
            >
              {t("hero.ctaDemo")}
            </button>
          )}
          <a className="button secondary" href="#campaigns">
            {t("hero.ctaEnroll")}
          </a>
        </div>

        <p className="hero-note">{t("verify.note")}</p>

        <ol className="how">
          {(["1", "2", "3"] as const).map((n) => (
            <li key={n}>
              <span className="how-num">{n}</span>
              <strong>{t(`hero.step${n}` as MessageKey)}</strong>
              <p>{t(`hero.step${n}.text` as MessageKey)}</p>
            </li>
          ))}
        </ol>
      </section>

      {msg && <p className="message">{msg}</p>}
      {loadError && <p className="message">{loadError}</p>}

      {demo && !wallet ? (
        <section className="demo-strip">
          <div>
            <span>{t("wallet.demoActive")}</span>
            {address && (
              <p className="meta">
                {t("wallet.demoCredential")}{" "}
                <span className="mono">{address}</span>.{" "}
                {t("wallet.demoCredentialHint")}
              </p>
            )}
          </div>
          <button
            className="secondary"
            onClick={() => {
              setDemo(false);
              setRun(null);
            }}
          >
            {t("wallet.demoExit")}
          </button>
        </section>
      ) : !wallet ? (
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
          {demoAvailable !== false && (
            <div className="row">
              <button
                className="secondary"
                onClick={() => {
                  setDemo(true);
                  setMsg("");
                }}
              >
                {t("wallet.demo")}
              </button>
            </div>
          )}
          {demoAvailable === false && <p className="meta">{t("wallet.devHint")}</p>}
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

      <div id="campaigns" />

      {active.map(({ deployment, view }) => {
        const reward = hexToText(deployment.rewardNameHex);
        const lock = deployment.lockPolicy ? hexToText(deployment.lockNameHex) : "ADA";
        const clock = now + clockOffset;
        const enrollOpen = Number(view.campaign.end) > clock;
        const vestStarted = Number(view.campaign.vestStart) <= clock;
        const unlockOpen = Number(view.campaign.lockUntil) <= clock;
        const canAct = Boolean(wallet) || demo;
        const isOwner =
          !demo &&
          deployment.owner.kind === "key" &&
          deployment.owner.hash === ownerHash;
        return (
          <section key={deployment.policyId} className="campaign">
            <div className="campaign-head">
              <h2>{deployment.tokenName}</h2>
              <div className="tags">
                <span className={enrollOpen ? "tag" : "tag muted"}>
                  {enrollOpen ? t("campaign.open") : t("campaign.closed")}
                </span>
                <span className="tag">
                  {view.campaign.participants === 1n
                    ? t("campaign.participantOne")
                    : t("campaign.participants", {
                        n: view.campaign.participants.toLocaleString(locale),
                      })}
                </span>
              </div>
            </div>

            {(() => {
              const budget = view.campaign.budget;
              const pct = (value: bigint) =>
                budget > 0n
                  ? Math.min(100, Number((value * 10_000n) / budget) / 100)
                  : 0;
              return (
                <>
                  <div className="progress" aria-hidden="true">
                    <span
                      className="fill allocated"
                      style={{ width: `${pct(view.allocated)}%` }}
                    />
                    <span
                      className="fill claimed"
                      style={{ width: `${pct(view.claimed)}%` }}
                    />
                  </div>
                  <p className="progress-legend">
                    <span>
                      <i className="sw allocated" />
                      {fmtAmount(view.allocated, reward)} {t("progress.allocated")}{" "}
                      ({pct(view.allocated).toLocaleString(locale, {
                        maximumFractionDigits: 1,
                      })}
                      %)
                    </span>
                    <span>
                      <i className="sw claimed" />
                      {fmtAmount(view.claimed, reward)} {t("progress.claimed")}
                    </span>
                    <span>
                      <i className="sw free" />
                      {fmtAmount(budget - view.allocated, reward)}{" "}
                      {t("progress.unallocated")}
                    </span>
                  </p>
                </>
              );
            })()}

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

            <p className="note">{t("metrics.costNote")}</p>

            <p className="meta">
              {t("campaign.lock")} {fmtAmount(view.campaign.lockAmount, lock)}{" "}
              {t("campaign.until")} {fmtDate(view.campaign.lockUntil)} ·{" "}
              {t("campaign.vesting")} {fmtDate(view.campaign.vestStart)} →{" "}
              {fmtDate(view.campaign.vestEnd)} · {t("campaign.close")}{" "}
              {fmtDate(view.campaign.end)}
            </p>

            <p className="verify">
              <a
                href={`https://preprod.cardanoscan.io/address/${deployment.campaignAddress}`}
                target="_blank"
                rel="noreferrer"
              >
                {t("verify.campaign")}:{" "}
                <span className="mono">{short(deployment.campaignAddress)}</span>
              </a>{" "}
              · {t("verify.nft")}:{" "}
              <span className="mono">{short(deployment.policyId)}</span>
            </p>

            <div className="row">
              <button
                disabled={busy || !canAct || !enrollOpen}
                title={
                  !canAct
                    ? t("action.needWallet")
                    : enrollOpen
                      ? undefined
                      : t("action.enrollClosed", { when: fmtDate(view.campaign.end) })
                }
                onClick={() => act("enroll", deployment)}
              >
                {t("action.enroll")}
              </button>
              <button
                disabled={busy || !canAct || !vestStarted}
                title={
                  !canAct
                    ? t("action.needWallet")
                    : vestStarted
                      ? undefined
                      : t("action.claimNotYet", {
                          when: fmtDate(view.campaign.vestStart),
                        })
                }
                onClick={() => act("claim", deployment)}
              >
                {t("action.claim")}
              </button>
              <button
                disabled={busy || !canAct || !unlockOpen}
                title={
                  !canAct
                    ? t("action.needWallet")
                    : unlockOpen
                      ? undefined
                      : t("action.unlockNotYet", {
                          when: fmtDate(view.campaign.lockUntil),
                        })
                }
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

            {!canAct && <p className="note">{t("action.readOnly")}</p>}

            <ul className="hints">
              <li>
                <strong>{t("action.enroll")}:</strong>{" "}
                {t("hint.enroll", {
                  amount: view.campaign.lockAmount.toLocaleString(locale),
                  lock,
                  until: fmtDate(view.campaign.lockUntil),
                  reward: view.campaign.rewardPerUser.toLocaleString(locale),
                  rewardUnit: reward,
                  vestEnd: fmtDate(view.campaign.vestEnd),
                })}
              </li>
              <li>
                <strong>{t("action.claim")}:</strong>{" "}
                {t("hint.claim", {
                  rewardUnit: reward,
                  vestStart: fmtDate(view.campaign.vestStart),
                  vestEnd: fmtDate(view.campaign.vestEnd),
                })}
              </li>
              <li>
                <strong>{t("action.unlock")}:</strong>{" "}
                {t("hint.unlock", {
                  amount: view.campaign.lockAmount.toLocaleString(locale),
                  lock,
                  until: fmtDate(view.campaign.lockUntil),
                })}
              </li>
            </ul>

            {run && run.policyId === deployment.policyId && (
              <ActionTimeline run={run} t={t} onDismiss={() => setRun(null)} />
            )}
          </section>
        );
      })}
        </>
      )}
    </main>
  );
}
