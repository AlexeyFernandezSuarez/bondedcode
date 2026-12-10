import { useEffect, useMemo, useState } from "react";
import { BrowserWallet, TxBuilder, output } from "@meshsdk/core";
import { createProvider, type NetworkName } from "./provider";

const NETWORK_ID: Record<NetworkName, number | null> = {
  devnet: 0,
  preview: 0,
  preprod: 0,
  mainnet: 1,
};

export default function App() {
  const [{ provider, network, label }] = useState(() => createProvider());
  const [wallet, setWallet] = useState<BrowserWallet | null>(null);
  const [address, setAddress] = useState("");
  const [lovelace, setLovelace] = useState("0");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("2");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const wallets = useMemo(() => BrowserWallet.getInstalledWallets(), []);

  useEffect(() => {
    if (!wallet) return;
    void (async () => {
      setAddress(await wallet.getChangeAddress());
      const balance = await wallet.getBalance();
      const ada = balance.find((a) => a.unit === "lovelace");
      setLovelace(ada?.quantity ?? "0");
    })();
  }, [wallet]);

  async function connect(id: string) {
    setMsg("");
    try {
      const w = await BrowserWallet.enable(id);
      const networkId = await w.getNetworkId();
      if (NETWORK_ID[network] !== null && networkId !== NETWORK_ID[network]) {
        setMsg(`La wallet está en otra red (networkId ${networkId}). Cambiala a ${network}.`);
        return;
      }
      setWallet(w);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function send() {
    if (!wallet) return;
    setBusy(true);
    setMsg("");
    try {
      const builder = new TxBuilder({ network: network === "devnet" ? "preprod" : network, provider });
      const built = await builder.build(
        output({ address: to, value: { lovelace: BigInt(Math.round(Number(amount) * 1_000_000)) } }),
        { payer: wallet },
      );
      await built.sign();
      await built.submit();
      setMsg(`Tx enviada: ${built.txHash}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Cardano DevX</h1>
        <span className="badge">{label}</span>
      </header>

      {!wallet ? (
        <section>
          <h2>Conectar wallet</h2>
          {wallets.length === 0 && <p>No hay wallets CIP-30 instaladas (Eternl, Lace, Vespr...).</p>}
          <div className="row">
            {wallets.map((w) => (
              <button key={w.id} onClick={() => connect(w.id)}>
                {w.name}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section>
          <h2>Wallet</h2>
          <p className="mono">{address}</p>
          <p>
            Balance: <strong>{(Number(lovelace) / 1_000_000).toFixed(2)} ADA</strong>
          </p>
          <button className="secondary" onClick={() => setWallet(null)}>
            Desconectar
          </button>
        </section>
      )}

      {wallet && (
        <section>
          <h2>Enviar ADA</h2>
          <label>
            Dirección destino
            <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="addr_test1..." />
          </label>
          <label>
            Monto (ADA)
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
          </label>
          <button disabled={busy || !to} onClick={send}>
            {busy ? "Enviando..." : "Enviar"}
          </button>
        </section>
      )}

      {msg && <p className="message">{msg}</p>}
    </main>
  );
}
