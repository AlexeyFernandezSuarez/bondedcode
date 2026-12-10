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
  "wallet.demoStarted":
    "Demo mode active: the server signs with a preprod wallet. No extension needed.",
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
  "wallet.demoStarted":
    "Modo demo activo: el servidor firma con una wallet de preprod. No hace falta instalar ninguna extensión.",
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
};

export function translateError(message: string, lang: Lang): string {
  for (const [needle, translations] of Object.entries(ERROR_MESSAGES)) {
    if (message.includes(needle)) return translations[lang];
  }
  return message;
}
