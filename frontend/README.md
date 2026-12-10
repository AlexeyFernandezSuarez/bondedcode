# Frontend — Tracción campaign dashboard

Dashboard de campañas de incentivos con recompensas vestidas, contra **preprod**.
Cumple el requisito del hackathon: **un solo comando** y una **provider key
externa** (Blockfrost, Demeter o Koios).

## Correr

```bash
cp .env.example .env.local   # completar una opción de provider
npm install
npm run dev
```

Desde la raíz:

```bash
just frontend
```

## Qué muestra

- Lista de campañas (desde `campaigns.json`, generado por el CLI de off-chain).
- Por campaña: budget, asignado, participantes, TVL atribuido, recompensas
  vestidas/reclamadas y costo por TVL.
- Acciones del participante: enroll (lockear el asset), claim (recompensa
  vestida) y unlock (principal).
- Estado del protocolo: `pause_protocol` del Settings de ContractsLibrary.
- **i18n ES/EN:** detecta el idioma del navegador (inglés por defecto para
  jueces; español para `es-*`), toggle ES/EN persistido en `localStorage`,
  fechas y números por locale.
- **Transparencia:** cada acción muestra qué hace (monto, token, fechas) y un
  timeline en vivo de *construir → firmar → enviar → confirmar → confirmado*
  con hash y link a Cardanoscan. Si un paso falla, se detiene ahí con el motivo
  real; no inventa progreso.
- **Responsive:** móvil/tablet/desktop, botones full-width en teléfono, targets
  táctiles de 44px, `viewport-fit=cover` y safe areas de iPhone/iPad. Probado
  con emulación en 360 (Android), 390 (iPhone), 768 (iPad) y 1280 (desktop).

## Provider

`src/provider.ts` elige, en orden:

1. Yaci devnet (`VITE_INDEXER_URL`).
2. Demeter Blockfrost (`VITE_DEMETER_BLOCKFROST_URL`).
3. Blockfrost (`VITE_BLOCKFROST_PROJECT_ID`).
4. Demeter UTxO RPC (`VITE_UTXORPC_URL` + `VITE_UTXORPC_KEY`).
5. Koios (`VITE_KOIOS_TOKEN`).

Sólo claves de **testnet** en el frontend. Nunca mnemonics ni `*.skey`.

## Hosting (raíz o subpath)

`vite.config.ts` usa `base: "./"` y la app hace `fetch("./campaigns.json")`, así
que el **mismo `dist`** funciona en la raíz del dominio (Vercel normal) y bajo un
subpath (ej. `https://host/traccion/`).

```bash
npm run build
# servidor estático de ejemplo, sin framework:
python3 -m http.server 4173 --directory dist
# o
npx serve dist
```

Cualquier host estático sirve `dist/` (Vercel, Netlify, Nginx, Apache, S3). El
provider key se toma de `frontend/.env.local` (ver `.env.example`); no commitear
`.env.local` ni un `dist` construido con una key real.

## Modo demo (sin wallet)

Para los jueces (o para probar sin instalar extensiones), `just demo` levanta un
servidor que firma con la **wallet de preprod** configurada en
`off-chain/.env.local` (`MNEMONIC` o `DEMO_MNEMONIC`). La UI muestra
**“Probar en modo demo (sin wallet)”**; Enroll/Claim/Unlock llaman a
`/api/enroll|claim|unlock` y el servidor firma y envía la transacción.

```bash
just demo          # sync de la última campaña + build + server-side signer
```

El servidor también se puede hostear para los jueces: alcanza con setear
`DEMETER_API_KEY` y `MNEMONIC` en el host. El mnemonic no viaja al navegador ni
se commitea. **Testnet only.**

### Configuración del demo (resumen)

- `off-chain/.env.local` (gitignored): `DEMETER_API_KEY` + `MNEMONIC` de la
  wallet de preprod que firma (o `DEMO_MNEMONIC` como override).
- `frontend/.env.local` (gitignored): `VITE_BLOCKFROST_PROJECT_ID` o
  `VITE_DEMETER_BLOCKFROST_URL` (o `VITE_KOIOS_TOKEN`) para el estado read-only.
- `just demo` → `http://localhost:4173` → “Probar en modo demo (sin wallet)”.

Los pasos completos, la tabla de variables y el hosting están en el README
raíz, sección **“Demo without a browser wallet (judges)”**.

## Integración con el contrato

El dashboard usa `CampaignContract` de `off-chain/src/campaign.ts` (el paquete
off-chain). Para el demo:

```bash
# 1. construir el off-chain (genera dist/)
just -f off-chain/Justfile build

# 2. copiar la campaña creada por el CLI
cp off-chain/campaigns.json frontend/public/campaigns.json
```

`campaigns.json` contiene sólo datos públicos (address, policy IDs, seed UTxO,
schedule); no incluye secretos.
