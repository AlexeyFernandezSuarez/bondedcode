# Frontend (Vite + React + MeshJS 2.x)

Starter mínimo para el requisito del hackathon: **corre contra preprod con un
solo comando** y acepta una **provider key externa** (Blockfrost o Koios).

## Correr

```bash
cp .env.example .env.local   # completar una opción
npm install
npm run dev
```

Desde la raíz del proyecto (si se agregó la recipe):

```bash
just frontend
```

## Qué incluye

- Conexión CIP-30 con `BrowserWallet` (Eternl, Lace, Vespr, etc.).
- Chequeo de red (preprod = networkId 0).
- Balance en ADA.
- Envío de ADA con `TxBuilder` (Mesh 2.x) y feedback del tx hash.
- Selección de provider por entorno: Yaci → Demeter Blockfrost → Blockfrost →
  UTxO RPC → Koios.

## Integración con el contrato

Reemplazar la sección "Enviar ADA" por las acciones del protocolo. Para
bloquear/gastar en un script, usar las partes de `TxBuilder` documentadas en la
skill `mesh-transaction`:

```ts
import { mConStr0, output, spend } from "@meshsdk/core";

// lock
output({ address: builder.scriptAddress(script), value: { lovelace: 5_000_000n }, datum: { type: "inline", data } })

// spend
spend.plutus({ utxo, script, redeemer: { data: mConStr0([]) } })
```

El blueprint está en `../blueprint/plutus.json`; el script se arma con
`applyParamsToScript`/`resolveScriptHash` (ver `mesh-core-cst`).

## Seguridad

- Sólo claves de **testnet** en el frontend.
- No poner mnemonics ni `*.skey` en el bundle.
- Validar la red antes de firmar.
- Mostrar el resumen (destino/monto) antes de pedir la firma en producción.
