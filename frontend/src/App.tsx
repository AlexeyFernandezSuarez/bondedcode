import { useEffect, useMemo, useState } from "react";
import { BrowserWallet, resolvePaymentKeyHash, type TxWallet } from "@meshsdk/core";
import {
  CampaignContract,
  type CampaignDeployment,
  type CampaignView,
} from "campaign-engine-off-chain";
import { createProvider, type NetworkName } from "./provider";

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

function fmtAmount(value: bigint, unit: string): string {
  const n = Number(value);
  return `${Number.isSafeInteger(n) ? n.toLocaleString() : value.toString()} ${unit}`;
}

function fmtDate(ms: number): string {
  return new Date(ms).toLocaleString();
}

export default function App() {
  const [{ provider, network, label }] = useState(() => createProvider());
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
        // Closed campaign or no campaign UTxO; keep it out of the dashboard.
        console.error("status failed", deployment.tokenName, e);
      }
    }
    setViews(next);
  }

  async function connect(id: string) {
    setMsg("");
    try {
      const w = await BrowserWallet.enable(id);
      const wNetwork = await w.getNetworkId();
      if (wNetwork !== networkId) {
        setMsg(`La wallet está en otra red (networkId ${wNetwork}); cambiá a ${network}.`);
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
        setMsg(`${kind} tx: ${data.txHash}`);
        await refreshViews();
      } catch (e) {
        setMsg(e instanceof Error ? e.message : String(e));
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
      setMsg(`${kind} tx: ${built.txHash}`);
      await refreshViews();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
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
        <div>
          <h1>Tracción</h1>
          <p className="subtitle">Campañas de incentivos con recompensas vestidas</p>
        </div>
        <span className="badge">{demo ? "Demo server-side (preprod)" : label}</span>
      </header>

      {!wallet ? (
        <section>
          <h2>Conectar wallet</h2>
          {wallets.length === 0 && (
            <p>No hay wallets CIP-30 instaladas (Eternl, Lace, Vespr...).</p>
          )}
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
                  setMsg(
                    "Modo demo activo: el servidor firma con una wallet de preprod. No hace falta instalar ninguna extensión.",
                  );
                }}
              >
                Probar en modo demo (sin wallet)
              </button>
            </div>
          )}
          {demo && (
            <p className="message">
              Modo demo activo: el servidor firma con una wallet de preprod. Las
              acciones son transacciones reales en preprod, sin extensión.
            </p>
          )}
          {!demoAvailable && (
            <p className="meta">
              Para probar sin wallet, abrí el demo server en{" "}
              <code>http://localhost:4173</code> (se inicia con{" "}
              <code>just demo</code>). Esta URL de desarrollo no tiene el API de
              firma.
            </p>
          )}
        </section>
      ) : (
        <section className="wallet">
          <p className="mono">{address}</p>
          <p>
            Balance: <strong>{(Number(balance) / 1_000_000).toFixed(2)} ADA</strong>
          </p>
          <button className="secondary" onClick={() => setWallet(null)}>
            Desconectar
          </button>
        </section>
      )}

      {loadError && <p className="message">{loadError}</p>}
      {msg && <p className="message">{msg}</p>}

      {campaigns.length === 0 && (
        <section>
          <h2>Sin campañas cargadas</h2>
          <p>
            Generá una campaña con el CLI y copiá <code>off-chain/campaigns.json</code>{" "}
            a <code>frontend/public/campaigns.json</code>.
          </p>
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
                {view.campaign.participants.toString()} participantes
              </span>
            </div>

            <div className="metrics">
              <div>
                <span>TVL atribuido</span>
                <strong>{fmtAmount(view.tvl, lock)}</strong>
              </div>
              <div>
                <span>Asignado</span>
                <strong>{fmtAmount(view.allocated, reward)}</strong>
              </div>
              <div>
                <span>En vesting</span>
                <strong>{fmtAmount(view.remaining, reward)}</strong>
              </div>
              <div>
                <span>Reclamado</span>
                <strong>{fmtAmount(view.claimed, reward)}</strong>
              </div>
              <div>
                <span>Costo por TVL</span>
                <strong>
                  {(Number(view.costPerTvl) / 1_000_000).toFixed(2)} {reward}/{lock}
                </strong>
              </div>
              <div>
                <span>Budget</span>
                <strong>{fmtAmount(view.campaign.budget, reward)}</strong>
              </div>
            </div>

            <p className="meta">
              Lock {fmtAmount(view.campaign.lockAmount, lock)} hasta{" "}
              {fmtDate(view.campaign.lockUntil)} · Vesting{" "}
              {fmtDate(view.campaign.vestStart)} → {fmtDate(view.campaign.vestEnd)} ·
              Cierre {fmtDate(view.campaign.end)}
            </p>

            <div className="row">
              <button disabled={busy || (!wallet && !demo)} onClick={() => act("enroll", deployment)}>
                Enroll
              </button>
              <button disabled={busy || (!wallet && !demo)} onClick={() => act("claim", deployment)}>
                Claim
              </button>
              <button disabled={busy || (!wallet && !demo)} onClick={() => act("unlock", deployment)}>
                Unlock
              </button>
              {isOwner && (
                <button disabled={busy || !wallet} onClick={() => act("close", deployment)}>
                  Close
                </button>
              )}
            </div>
          </section>
        );
      })}
    </main>
  );
}
