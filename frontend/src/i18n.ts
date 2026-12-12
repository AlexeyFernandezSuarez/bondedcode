/**
 * ES/EN copy and error translation.
 *
 * The English map is the reference: `MessageKey` is derived from it, so a
 * missing Spanish key is a type error. `translateError` maps the validator's
 * and demo server's error strings to friendly copy without hiding the original
 * message when it is unknown.
 */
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
  "app.subtitle": "Vested incentive campaigns on Cardano",
  "app.documentTitle": "Tracción — incentive campaigns",
  "create.eyebrow": "For protocols",
  "create.title": "Create a campaign",
  "create.sub":
    "Configure the campaign, preview the numbers and sign with your CIP-30 wallet. The campaign is created on preprod.",
  "create.back": "Back to dashboard",
  "create.walletHint": "Connect the wallet that will own the campaign and fund the reward budget.",
  "create.rewardBalance": "Reward balance: {amount} {unit}",
  "create.tokenName": "Campaign name",
  "create.rewardPolicy": "Reward policy (empty = ADA)",
  "create.rewardName": "Reward token name",
  "create.rewardPerUser": "Reward per participant (base units)",
  "create.budget": "Reward budget (base units)",
  "create.lockPolicy": "Lock asset policy (empty = ADA)",
  "create.lockName": "Lock asset name",
  "create.lockAmount": "Lock amount (base units)",
  "create.end": "Enrollment ends",
  "create.lockUntil": "Principal unlocks",
  "create.vestStart": "Vesting starts",
  "create.vestEnd": "Vesting ends",
  "create.vestRecovery": "Recovery time",
  "create.maxParticipants": "Maximum positions",
  "create.estimatedTvl": "Estimated TVL at full enrollment",
  "create.rewardPool": "Reward pool",
  "create.submit": "Create campaign",
  "create.view": "View campaign",
  "create.registered": "Campaign registered in the dashboard list.",
  "create.localOnly":
    "Campaign created on-chain, but this URL has no registry API; it was saved in this browser only.",
  "create.ada": "ADA",
  "create.walletNeedsProvider":
    "This browser has no provider key; use the demo signer below, or run the dev server with frontend/.env.local.",
  "create.demoHint":
    "No wallet? Create it with the demo signer on preprod. The campaign owner will be the demo wallet.",
  "create.demoSubmit": "Create with the demo signer",
  "create.err.noProvider":
    "The create form needs a browser provider: run the dev server with frontend/.env.local, or use the CLI.",
  "create.err.tokenName": "The campaign name must be 1–32 bytes.",
  "create.err.rewardPolicy": "The reward policy is required (the reward asset cannot be ADA).",
  "create.err.rewardPerUser": "The reward per participant must be greater than zero.",
  "create.err.budget": "The budget must be at least the reward per participant.",
  "create.err.lockAmount": "The lock amount must be greater than zero.",
  "create.err.endFuture": "The enrollment deadline must be in the future.",
  "create.err.endVestStart": "Enrollment must end before vesting starts.",
  "create.err.vestOrder": "Vesting must start before it ends, and end before recovery.",
  "create.err.policy": "A policy id must be 56 hex characters.",
  "create.err.lockName": "A lock policy needs a lock asset name.",
  "create.step.building": "Building the transaction",
  "create.step.signing": "Waiting for your wallet signature",
  "create.step.signingDemo": "Signing with the demo signer",
  "create.step.submitting": "Submitting to preprod",
  "create.step.confirming": "Waiting for confirmation",
  "create.step.confirmed": "Confirmed on preprod",

  "nav.language": "Language",
  "nav.campaigns": "Campaigns",
  "nav.protocols": "For protocols",
  "nav.create": "Create campaign",

  "pro.eyebrow": "For protocols & DAOs",
  "pro.title": "Pay for liquidity you can prove.",
  "pro.sub":
    "Tracción turns an incentive budget into a vested campaign with on-chain attribution. You see what the campaign bought, per unit of TVL, before you fund the next one.",
  "pro.cta": "Talk to us",
  "pro.seeLive": "See the live campaign",
  "pro.why": "Why a protocol runs a campaign here",
  "pro.feature1.title": "Attributed TVL",
  "pro.feature1.text":
    "Every position is tied to the campaign NFT that paid for it. TVL is counted per campaign, not per wallet.",
  "pro.feature2.title": "Vesting by default",
  "pro.feature2.text":
    "Rewards unlock linearly through ContractsLibrary's vesting validator; the principal stays locked until the unlock date.",
  "pro.feature3.title": "A public record",
  "pro.feature3.text":
    "Allocations, claims and the remaining budget are on-chain. Show the DAO the numbers, not a spreadsheet.",
  "pro.pricing": "Pricing",
  "pro.fee.label": "Campaign fee",
  "pro.fee.value": "2% of the reward budget",
  "pro.fee.note":
    "Charged once, when the campaign is created. A $100,000 campaign costs $2,000.",
  "pro.saas.label": "Analytics",
  "pro.saas.value": "$99–$499 / month",
  "pro.saas.note":
    "Per campaign or per protocol: dashboard, exports and alerts. Free during a pilot.",
  "pro.calc.label": "Campaign budget (USD)",
  "pro.calc.fee": "Campaign fee (2%):",
  "pro.pricing.note":
    "Illustrative pricing. The fee is a fraction of a budget the protocol already spends.",
  "pro.launch": "Launch a campaign",
  "pro.step1.title": "Configure",
  "pro.step1.text":
    "One CLI command sets the reward, the qualifying asset, the lock, the deadline and the vesting schedule.",
  "pro.step2.title": "Fund",
  "pro.step2.text":
    "The campaign state holds the reward budget and the campaign NFT; the address is the campaign's public identity.",
  "pro.step3.title": "Publish",
  "pro.step3.text":
    "Share the dashboard. Participants enroll, claim vested rewards and unlock their principal.",
  "pro.launch.note":
    "Today the console is the CLI; a hosted console is on the roadmap.",
  "pro.pilot": "Run a pilot",
  "pro.pilot.text":
    "One campaign, one protocol, published numbers. Tell us the asset and the budget.",
  "pro.repo": "Repository",
  "pro.create": "Create a campaign",

  "hero.eyebrow": "Live on Cardano preprod",
  "hero.title": "Incentives that vest. Liquidity that stays.",
  "hero.sub":
    "Tracción turns a token budget into an on-chain campaign: participants lock the qualifying asset, rewards vest over time, and every unit of TVL is attributed and publicly verifiable.",
  "hero.ctaDemo": "Try it — no wallet needed",
  "hero.ctaEnroll": "See the open campaign",
  "hero.how": "How a campaign works",
  "hero.step1": "Configure",
  "hero.step1.text":
    "Budget, reward per participant, lock asset and amount, deadline and vesting schedule.",
  "hero.step2": "Lock & vest",
  "hero.step2.text":
    "The participant locks the asset; the campaign creates a position and a ContractsLibrary vesting UTxO.",
  "hero.step3": "Claim & verify",
  "hero.step3.text":
    "Rewards vest linearly. The dashboard reads the chain: allocated, vested, claimed and cost per TVL.",
  "stats.participants": "Positions opened",
  "stats.tvl": "TVL attributed",
  "stats.allocated": "Rewards allocated",
  "verify.campaign": "Campaign address",
  "verify.nft": "Campaign NFT",
  "verify.note": "Every number on this page is read from preprod.",
  "progress.allocated": "allocated",
  "progress.claimed": "claimed",
  "progress.unallocated": "unallocated",
  "metrics.costNote":
    "Reward tokens allocated per unit of locked TVL: the price of the liquidity a campaign bought.",
  "wallet.noProvider":
    "No chain provider configured. Set VITE_BLOCKFROST_PROJECT_ID in frontend/.env.local for wallet mode; the demo server does not need it.",

  "wallet.connect": "Connect wallet",
  "wallet.none": "No CIP-30 wallets installed (Eternl, Lace, Vespr...).",
  "wallet.demo": "Try demo mode (no wallet)",
  "wallet.demoTitle": "Demo mode",
  "wallet.demoExit": "Exit demo mode",
  "wallet.demoActive":
    "Demo mode active: each browser session gets its own preprod credential and the server signs real preprod transactions. No extension.",
  "wallet.demoCredential": "Demo credential (preprod)",
  "wallet.demoCredentialHint":
    "Fresh key per browser session; the server signs. Each credential can enroll once per campaign.",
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
  "campaign.participants": "{n} positions",
  "campaign.participantOne": "1 position",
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
  "action.enrollClosed": "Enrollment closed on {when}.",
  "action.claimNotYet": "Claim opens when vesting starts, on {when}.",
  "action.unlockNotYet": "Unlock opens on {when}.",
  "action.needWallet": "Connect a CIP-30 wallet or use the demo server.",
  "action.readOnly":
    "Read-only view: the numbers come from preprod. To enroll, claim or unlock, connect a CIP-30 wallet or open the demo server (no wallet needed).",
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
  "step.note.slow":
    "Preprod accepted the transaction but has not included it yet. The hash is final; the dashboard keeps watching.",
  "run.pending":
    "The transaction was submitted to preprod but the network has not included it yet. Preprod is slow right now; open the hash above to check it.",
  "run.timeout":
    "The transaction was submitted, but confirmation is taking longer than expected. Check the explorer.",
  "step.building": "Building the transaction",
  "step.signing": "Signing with this session's demo credential",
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
  "app.subtitle": "Campañas de incentivos con vesting on-chain",
  "app.documentTitle": "Tracción — campañas de incentivos",
  "create.eyebrow": "Para protocolos",
  "create.title": "Crear una campaña",
  "create.sub":
    "Configurá la campaña, mirá los números y firmá con tu wallet CIP-30. La campaña se crea en preprod.",
  "create.back": "Volver al dashboard",
  "create.walletHint": "Conectá la wallet que será dueña de la campaña y que fondea el budget.",
  "create.rewardBalance": "Balance de recompensa: {amount} {unit}",
  "create.tokenName": "Nombre de la campaña",
  "create.rewardPolicy": "Policy de la recompensa (vacío = ADA)",
  "create.rewardName": "Nombre del token de recompensa",
  "create.rewardPerUser": "Recompensa por participante (unidades base)",
  "create.budget": "Budget de recompensas (unidades base)",
  "create.lockPolicy": "Policy del activo a bloquear (vacío = ADA)",
  "create.lockName": "Nombre del activo a bloquear",
  "create.lockAmount": "Monto a bloquear (unidades base)",
  "create.end": "Fin de inscripción",
  "create.lockUntil": "Desbloqueo del principal",
  "create.vestStart": "Inicio del vesting",
  "create.vestEnd": "Fin del vesting",
  "create.vestRecovery": "Recovery",
  "create.maxParticipants": "Máximo de posiciones",
  "create.estimatedTvl": "TVL estimado con inscripción completa",
  "create.rewardPool": "Pool de recompensas",
  "create.submit": "Crear campaña",
  "create.view": "Ver campaña",
  "create.registered": "Campaña registrada en la lista del dashboard.",
  "create.localOnly":
    "La campaña se creó on-chain, pero esta URL no tiene API de registro; quedó guardada solo en este navegador.",
  "create.ada": "ADA",
  "create.walletNeedsProvider":
    "Este navegador no tiene key de provider; usá el firmante demo de abajo, o corré el dev server con frontend/.env.local.",
  "create.demoHint":
    "¿Sin wallet? Creala con el firmante demo en preprod. El dueño de la campaña será la wallet demo.",
  "create.demoSubmit": "Crear con el firmante demo",
  "create.err.noProvider":
    "El formulario necesita un provider en el navegador: corré el dev server con frontend/.env.local, o usá la CLI.",
  "create.err.tokenName": "El nombre debe tener entre 1 y 32 bytes.",
  "create.err.rewardPolicy": "La policy de la recompensa es obligatoria (la recompensa no puede ser ADA).",
  "create.err.rewardPerUser": "La recompensa por participante debe ser mayor que cero.",
  "create.err.budget": "El budget debe ser al menos la recompensa por participante.",
  "create.err.lockAmount": "El monto a bloquear debe ser mayor que cero.",
  "create.err.endFuture": "La fecha de cierre debe ser futura.",
  "create.err.endVestStart": "La inscripción debe cerrar antes de que empiece el vesting.",
  "create.err.vestOrder": "El vesting debe empezar antes de terminar, y terminar antes del recovery.",
  "create.err.policy": "Una policy id debe tener 56 caracteres hex.",
  "create.err.lockName": "Si hay policy de lock, hace falta el nombre del activo.",
  "create.step.building": "Construyendo la transacción",
  "create.step.signing": "Esperando la firma de tu wallet",
  "create.step.signingDemo": "Firmando con el firmante demo",
  "create.step.submitting": "Enviando a preprod",
  "create.step.confirming": "Esperando confirmación",
  "create.step.confirmed": "Confirmado en preprod",

  "nav.language": "Idioma",
  "nav.campaigns": "Campañas",
  "nav.protocols": "Para protocolos",
  "nav.create": "Crear campaña",

  "pro.eyebrow": "Para protocolos y DAOs",
  "pro.title": "Pagá por liquidez que podés probar.",
  "pro.sub":
    "Tracción convierte un presupuesto de incentivos en una campaña con vesting y atribución on-chain. Ves qué compró la campaña, por unidad de TVL, antes de financiar la siguiente.",
  "pro.cta": "Hablemos",
  "pro.seeLive": "Ver la campaña en vivo",
  "pro.why": "Por qué un protocolo corre una campaña acá",
  "pro.feature1.title": "TVL atribuido",
  "pro.feature1.text":
    "Cada posición está atada al NFT de la campaña que la pagó. El TVL se cuenta por campaña, no por wallet.",
  "pro.feature2.title": "Vesting por defecto",
  "pro.feature2.text":
    "La recompensa se libera linealmente con el validador de vesting de ContractsLibrary; el principal queda bloqueado hasta la fecha de desbloqueo.",
  "pro.feature3.title": "Registro público",
  "pro.feature3.text":
    "Asignaciones, reclamos y budget restante están on-chain. Mostrale a la DAO números, no una planilla.",
  "pro.pricing": "Precio",
  "pro.fee.label": "Fee de campaña",
  "pro.fee.value": "2% del budget de recompensas",
  "pro.fee.note":
    "Se cobra una vez, al crear la campaña. Una campaña de $100.000 cuesta $2.000.",
  "pro.saas.label": "Analítica",
  "pro.saas.value": "$99–$499 / mes",
  "pro.saas.note":
    "Por campaña o por protocolo: dashboard, exportes y alertas. Gratis durante el piloto.",
  "pro.calc.label": "Budget de la campaña (USD)",
  "pro.calc.fee": "Fee de campaña (2%):",
  "pro.pricing.note":
    "Precio ilustrativo. El fee es una fracción de un presupuesto que el protocolo ya gasta.",
  "pro.launch": "Lanzar una campaña",
  "pro.step1.title": "Configurar",
  "pro.step1.text":
    "Un comando de CLI define la recompensa, el activo a bloquear, el lock, la fecha límite y el vesting.",
  "pro.step2.title": "Fondear",
  "pro.step2.text":
    "El estado de la campaña guarda el budget y el NFT de campaña; la dirección es la identidad pública.",
  "pro.step3.title": "Publicar",
  "pro.step3.text":
    "Compartí el dashboard. Los participantes se inscriben, reclaman lo vestido y desbloquean su principal.",
  "pro.launch.note":
    "Hoy la consola es la CLI; una consola hosteada está en el roadmap.",
  "pro.pilot": "Correr un piloto",
  "pro.pilot.text":
    "Una campaña, un protocolo, números publicados. Contanos el activo y el budget.",
  "pro.repo": "Repositorio",
  "pro.create": "Crear una campaña",

  "hero.eyebrow": "En vivo en Cardano preprod",
  "hero.title": "Incentivos que visten. Liquidez que se queda.",
  "hero.sub":
    "Tracción convierte un presupuesto en tokens en una campaña on-chain: el participante bloquea el activo, la recompensa viste en el tiempo y cada unidad de TVL queda atribuida y verificable públicamente.",
  "hero.ctaDemo": "Probalo — sin wallet",
  "hero.ctaEnroll": "Ver la campaña abierta",
  "hero.how": "Cómo funciona una campaña",
  "hero.step1": "Configurar",
  "hero.step1.text":
    "Budget, recompensa por participante, activo y monto a bloquear, fecha límite y vesting.",
  "hero.step2": "Bloquear y vestir",
  "hero.step2.text":
    "El participante bloquea el activo; la campaña crea una posición y un UTxO de vesting de ContractsLibrary.",
  "hero.step3": "Reclamar y verificar",
  "hero.step3.text":
    "La recompensa viste linealmente. El dashboard lee la cadena: asignado, vestido, reclamado y costo por TVL.",
  "stats.participants": "Posiciones abiertas",
  "stats.tvl": "TVL atribuido",
  "stats.allocated": "Recompensas asignadas",
  "verify.campaign": "Dirección de campaña",
  "verify.nft": "NFT de campaña",
  "verify.note": "Cada número de esta página se lee de preprod.",
  "progress.allocated": "asignado",
  "progress.claimed": "reclamado",
  "progress.unallocated": "sin asignar",
  "metrics.costNote":
    "Tokens de recompensa asignados por unidad de TVL bloqueado: el precio de la liquidez que compró la campaña.",
  "wallet.noProvider":
    "No hay provider configurado. Poné VITE_BLOCKFROST_PROJECT_ID en frontend/.env.local para el modo wallet; el demo server no lo necesita.",

  "wallet.connect": "Conectar wallet",
  "wallet.none": "No hay wallets CIP-30 instaladas (Eternl, Lace, Vespr...).",
  "wallet.demo": "Probar en modo demo (sin wallet)",
  "wallet.demoTitle": "Modo demo",
  "wallet.demoExit": "Salir del modo demo",
  "wallet.demoActive":
    "Modo demo activo: cada sesión del navegador recibe su propia credencial de preprod y el servidor firma transacciones reales. Sin extensión.",
  "wallet.demoCredential": "Credencial demo (preprod)",
  "wallet.demoCredentialHint":
    "Clave nueva por sesión; firma el servidor. Cada credencial puede inscribirse una vez por campaña.",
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
  "campaign.participants": "{n} posiciones",
  "campaign.participantOne": "1 posición",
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
  "action.enrollClosed": "La inscripción cerró el {when}.",
  "action.claimNotYet": "Reclamar se habilita cuando empieza el vesting, el {when}.",
  "action.unlockNotYet": "Desbloquear se habilita el {when}.",
  "action.needWallet": "Conectá una wallet CIP-30 o usá el demo server.",
  "action.readOnly":
    "Vista de solo lectura: los números vienen de preprod. Para inscribirte, reclamar o desbloquear, conectá una wallet CIP-30 o abrí el demo server (sin wallet).",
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
  "step.note.slow":
    "Preprod aceptó la transacción pero todavía no la incluyó. El hash es definitivo; el dashboard sigue esperando.",
  "run.pending":
    "La transacción se envió a preprod pero la red todavía no la incluyó. Preprod está lenta ahora; abrí el hash de arriba para verificarla.",
  "run.timeout":
    "La transacción se envió, pero la confirmación está tardando más de lo esperado. Revisá el explorador.",
  "step.building": "Construyendo la transacción",
  "step.signing": "Firmando con la credencial demo de esta sesión",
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
  "Nothing is vested yet in this campaign": {
    en: "Nothing has vested yet in this campaign; the vesting timeline has not started.",
    es: "Todavía no hay nada vestido en esta campaña; el vesting no comenzó.",
  },
  "No unlocked position is available": {
    en: "No position is unlocked yet in this campaign; the lock time has not passed.",
    es: "Todavía no hay una posición desbloqueada en esta campaña; no pasó el tiempo de bloqueo.",
  },
  "This demo session reached its action limit": {
    en: "This demo session reached its action limit. Reload the page for a fresh demo credential.",
    es: "Esta sesión demo alcanzó su límite de acciones. Recargá la página para obtener una credencial nueva.",
  },
};

/**
 * Translate a known error message by substring, in either language. Unknown
 * messages are returned verbatim: the real reason is always shown.
 */
export function translateError(message: string, lang: Lang): string {
  for (const [needle, translations] of Object.entries(ERROR_MESSAGES)) {
    if (message.includes(needle)) return translations[lang];
  }
  return message;
}
