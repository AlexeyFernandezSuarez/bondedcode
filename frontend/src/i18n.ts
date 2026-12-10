// Minimal i18n for the Tracción dashboard. No dependency: a typed dictionary,
// browser-language detection, a persisted toggle, and locale-aware dates/numbers.
export type Lang = "en" | "es";

export const LOCALE: Record<Lang, string> = {
  en: "en-US",
  es: "es-AR",
};

const STORAGE_KEY = "traccion.lang";

const en = {
  "app.title": "Tracción",
  "app.subtitle": "Incentive campaigns with vested rewards",
  "app.documentTitle": "Tracción — incentive campaigns",
  "nav.language": "Language",

  "wallet.connect": "Connect wallet",
  "wallet.none": "No CIP-30 wallets installed (Eternl, Lace, Vespr...).",
  "wallet.demo": "Try demo mode (no wallet)",
  "wallet.demoTitle": "Demo mode",
  "wallet.demoExit": "Exit demo mode",
  "wallet.demoActive":
    "Demo mode active: the server signs with a preprod wallet. Actions are real preprod transactions, no extension.",
  "wallet.devHint":
    "To test without a wallet, open the demo server at http://localhost:4173 (start it with `just demo`). This dev URL has no signing API.",
  "wallet.wrongNetwork":
    "The wallet is on another network (networkId {id}); switch to {network}.",
  "wallet.address": "Address",
  "wallet.balance": "Balance",
  "wallet.disconnect": "Disconnect",

  "campaign.none": "No campaigns loaded",
  "campaign.noneHint":
    "Create a campaign with the CLI and copy off-chain/campaigns.json to frontend/public/campaigns.json.",
  "campaign.participants": "{n} participants",
  "campaign.participantOne": "1 participant",
  "campaign.open": "Enrollment open",
  "campaign.closed": "Enrollment closed",
  "campaign.lock": "Lock",
  "campaign.until": "until",
  "campaign.vesting": "Vesting",
  "campaign.close": "Close",

  "metrics.tvl": "TVL attributed",
  "metrics.allocated": "Allocated",
  "metrics.vesting": "In vesting",
  "metrics.claimed": "Claimed",
  "metrics.cost": "Cost per TVL",
  "metrics.budget": "Budget",

  "action.enroll": "Enroll",
  "action.claim": "Claim",
  "action.unlock": "Unlock",
  "action.close": "Close",
  "hint.enroll":
    "Locks {amount} {lock} until {until}. In exchange it allocates {reward} {rewardUnit}, vested until {vestEnd}.",
  "hint.claim":
    "Releases the {rewardUnit} already vested to your wallet (vesting {vestStart} → {vestEnd}). The rest keeps vesting; your position is untouched.",
  "hint.unlock": "Returns your {amount} {lock}. Only possible after {until}.",

  "run.title": "{kind} progress",
  "run.provider": "Signer: {provider}",
  "run.hash": "Transaction hash",
  "run.explorer": "View on Cardanoscan",
  "run.dismiss": "Dismiss",
  "run.timeout":
    "The transaction was submitted, but confirmation is taking longer than expected. Check the explorer.",
  "step.building": "Building the transaction",
  "step.signing": "Signing with the preprod demo wallet",
  "step.signingWallet": "Waiting for your wallet signature",
  "step.submitting": "Submitting to preprod",
  "step.confirming": "Waiting for block confirmation",
  "step.confirmed": "Confirmed on preprod",
  "step.detail.building":
    "Reading the campaign, the position and the vesting; checking the enrollment window, the budget and the wallet tokens.",
  "step.detail.signing":
    "The server signs with the preprod demo wallet. The mnemonic never reaches the browser.",
  "step.detail.signingWallet":
    "Your CIP-30 wallet will ask for approval. Nothing is sent until you sign.",
  "step.detail.submitting":
    "Sending the signed transaction. On 429/network errors the server retries with exponential backoff (and the fallback provider when configured).",
  "step.detail.confirming":
    "Waiting for the transaction to be included in a block; the indexer may take a few seconds.",
  "step.detail.confirmed":
    "The transaction is on preprod; the dashboard refreshes from the chain.",
  "step.detail.timeout":
    "Submitted, but confirmation is taking longer than expected. Check the explorer.",
  "step.note.retry":
    "Transient provider error detected; retrying with backoff.",
  "step.note.fallback":
    "Primary provider failed; retrying with the fallback provider.",
  "step.note.mempool":
    "The transaction may already be in the mempool; waiting for confirmation.",
  "demo.badge": "Demo server-side (preprod)",
  "message.tx": "{kind} tx: {hash}",
} as const;

export type MessageKey = keyof typeof en;

const es: Record<MessageKey, string> = {
  "app.title": "Tracción",
  "app.subtitle": "Campañas de incentivos con recompensas vestidas",
  "app.documentTitle": "Tracción — campañas de incentivos",
  "nav.language": "Idioma",

  "wallet.connect": "Conectar wallet",
  "wallet.none": "No hay wallets CIP-30 instaladas (Eternl, Lace, Vespr...).",
  "wallet.demo": "Probar en modo demo (sin wallet)",
  "wallet.demoTitle": "Modo demo",
  "wallet.demoExit": "Salir del modo demo",
  "wallet.demoActive":
    "Modo demo activo: el servidor firma con una wallet de preprod. Las acciones son transacciones reales en preprod, sin extensión.",
  "wallet.devHint":
    "Para probar sin wallet, abrí el demo server en http://localhost:4173 (se inicia con `just demo`). Esta URL de desarrollo no tiene el API de firma.",
  "wallet.wrongNetwork":
    "La wallet está en otra red (networkId {id}); cambiá a {network}.",
  "wallet.address": "Dirección",
  "wallet.balance": "Balance",
  "wallet.disconnect": "Desconectar",

  "campaign.none": "Sin campañas cargadas",
  "campaign.noneHint":
    "Generá una campaña con el CLI y copiá off-chain/campaigns.json a frontend/public/campaigns.json.",
  "campaign.participants": "{n} participantes",
  "campaign.participantOne": "1 participante",
  "campaign.open": "Inscripción abierta",
  "campaign.closed": "Inscripción cerrada",
  "campaign.lock": "Lock",
  "campaign.until": "hasta",
  "campaign.vesting": "Vesting",
  "campaign.close": "Cierre",

  "metrics.tvl": "TVL atribuido",
  "metrics.allocated": "Asignado",
  "metrics.vesting": "En vesting",
  "metrics.claimed": "Reclamado",
  "metrics.cost": "Costo por TVL",
  "metrics.budget": "Budget",

  "action.enroll": "Inscribirse",
  "action.claim": "Reclamar",
  "action.unlock": "Desbloquear",
  "action.close": "Cerrar",
  "hint.enroll":
    "Bloquea {amount} {lock} hasta {until}. A cambio asigna {reward} {rewardUnit}, con vesting hasta {vestEnd}.",
  "hint.claim":
    "Libera a tu wallet el {rewardUnit} ya vestido (vesting {vestStart} → {vestEnd}). El resto sigue vistiendo; tu posición no se toca.",
  "hint.unlock": "Devuelve tus {amount} {lock}. Solo es posible después de {until}.",

  "run.title": "Progreso de {kind}",
  "run.provider": "Firmante: {provider}",
  "run.hash": "Hash de la transacción",
  "run.explorer": "Ver en Cardanoscan",
  "run.dismiss": "Cerrar",
  "run.timeout":
    "La transacción se envió, pero la confirmación está tardando más de lo esperado. Revisá el explorador.",
  "step.building": "Construyendo la transacción",
  "step.signing": "Firmando con la wallet demo de preprod",
  "step.signingWallet": "Esperando la firma de tu wallet",
  "step.submitting": "Enviando a preprod",
  "step.confirming": "Esperando confirmación en bloque",
  "step.confirmed": "Confirmado en preprod",
  "step.detail.building":
    "Leyendo la campaña, la posición y el vesting; verificando la ventana de inscripción, el budget y los tokens de la wallet.",
  "step.detail.signing":
    "El servidor firma con la wallet demo de preprod. El mnemonic nunca llega al navegador.",
  "step.detail.signingWallet":
    "Tu wallet CIP-30 va a pedir aprobación. No se envía nada hasta que firmes.",
  "step.detail.submitting":
    "Enviando la transacción firmada. Ante 429/errores de red, el servidor reintenta con backoff exponencial (y el provider fallback si está configurado).",
  "step.detail.confirming":
    "Esperando que la transacción se incluya en un bloque; el indexer puede tardar unos segundos.",
  "step.detail.confirmed":
    "La transacción está en preprod; el dashboard se refresca desde la cadena.",
  "step.detail.timeout":
    "Enviada, pero la confirmación está tardando. Revisá el explorador.",
  "step.note.retry":
    "Error transitorio del provider; reintentando con backoff.",
  "step.note.fallback":
    "Falló el provider primario; reintentando con el provider fallback.",
  "step.note.mempool":
    "La transacción puede estar ya en el mempool; esperando confirmación.",
  "demo.badge": "Demo del servidor (preprod)",
  "message.tx": "{kind} tx: {hash}",
};

export const MESSAGES: Record<Lang, Record<MessageKey, string>> = { en, es };

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "es") return saved;
  } catch {
    // localStorage unavailable
  }
  const browser = (
    navigator.languages?.[0] ||
    navigator.language ||
    "en"
  ).toLowerCase();
  return browser.startsWith("es") ? "es" : "en";
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export function translator(lang: Lang) {
  return (
    key: MessageKey,
    vars?: Record<string, string | number>,
  ): string => {
    let text = MESSAGES[lang][key] ?? MESSAGES.en[key] ?? key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        text = text.replaceAll(`{${name}}`, String(value));
      }
    }
    return text;
  };
}

// The off-chain library throws English messages; localize the ones a reviewer
// is likely to hit, otherwise show the original text.
const ERROR_MESSAGES: Record<string, Record<Lang, string>> = {
  "Campaign enrollment window is closed": {
    en: "The campaign enrollment window is closed.",
    es: "La ventana de inscripción de la campaña está cerrada.",
  },
  "Nothing vested yet": {
    en: "Nothing has vested yet.",
    es: "Todavía no hay nada vestido.",
  },
  "No vesting UTxO for this user": {
    en: "No vesting UTxO for this user.",
    es: "No hay un UTxO de vesting para este usuario.",
  },
  "No position UTxO for this user": {
    en: "No position UTxO for this user.",
    es: "No hay una posición para este usuario.",
  },
  "Campaign UTxO not found": {
    en: "Campaign UTxO not found.",
    es: "No se encontró el UTxO de la campaña.",
  },
  "Settings UTxO not found": {
    en: "Settings UTxO not found.",
    es: "No se encontró el UTxO de Settings.",
  },
  "Demo action limit reached": {
    en: "The demo action limit was reached.",
    es: "Se alcanzó el límite de acciones del demo.",
  },
};

export function translateError(message: string, lang: Lang): string {
  for (const [needle, translations] of Object.entries(ERROR_MESSAGES)) {
    if (message.includes(needle)) return translations[lang];
  }
  return message;
}
