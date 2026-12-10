# Wallet de preprod — deploy y demo

## Qué se creó

`scripts/create-wallet-wsl.sh` generó una wallet **solo para preprod**:

- Seed + address: `wallet/deploy.env` (modo 0600, `wallet/` está gitignored).
- **Nunca** se imprime ni se commitea la seed.
- Address pública:
  `addr_test1qpz4j35gpgjnve6n8hrq6wlfs94jwpgpstv0hfeawfmhd3dwr57f29aapfq0d55m9p6cnzp900rx265mjr2zfzsqqukqkpfgv3`

## Fondear

1. Abrir el faucet: <https://docs.cardano.org/cardano-testnets/tools/faucet>
2. Ambiente: **Red de prueba de preproducción**.
3. Acción: **Recibir prueba ADA**.
4. Pegar la address de arriba.
5. Resolver el reCAPTCHA y click en **Solicitar fondos**.
6. Verificar saldo:

```bash
node scripts/wallet-balance.mjs
```

### Estado (8 dic 2026)

- Faucet OK: **10.000 ADA** en preprod.
- Tx del faucet:
  `e57cd1d7b8132be92125e7d4a48edd26942761aa9b352cec830ed4f6a8356b5e`
- Smoke test (1 ADA a la misma wallet) OK:
  `46f863419d1e594c59cbda8a5287086b65aa78b1f7f882c20cb27639e27e43aa`
- Explorer: <https://preprod.cardanoscan.io/address/addr_test1qpz4j35gpgjnve6n8hrq6wlfs94jwpgpstv0hfeawfmhd3dwr57f29aapfq0d55m9p6cnzp900rx265mjr2zfzsqqukqkpfgv3>

## Usarla en Eternl (para la demo)

1. Instalar la extensión de Eternl (Chrome/Edge/Brave).
2. **Restaurar** wallet desde la seed de `wallet/deploy.env`
   (`MNEMONIC="..."`, 24 palabras).
3. Poner una spending password.
4. Cambiar la red a **Preprod**.
5. Verificar que la address coincide con la de arriba antes de firmar nada.

### Verificación (8 dic 2026)

- Importada en Eternl (web) en **Preprod**, path `m/1852'/1815'/0'/0/0`.
- Address en “Recibir”: `addr_test1qpz4j35gpgjnve6n8hrq6wlfs94jwpgpst...kpfgv3` ✅
- Saldo: **9.999,83 tADA** ✅
- Historial: +10.000 (faucet) y −0,168317 (smoke test). ✅
- El portapapeles se limpió después de importar.

Si preferís no importar la seed, creá una wallet nueva en Eternl y pasame la
address pública para fondearla por separado.

## Reglas de seguridad

- Esta wallet es **solo testnet**. No mandar ADA real.
- No pegar la seed en el chat, en GitHub, ni en el frontend.
- El frontend sólo recibe una **provider key** (Blockfrost/Demeter), nunca la
  seed.
- Para mainnet (fuera del hackathon) usar hardware wallet o una wallet nueva.

## Deploy headless

El deploy de validadores puede firmar con esta wallet desde MeshJS sin abrir
Eternl. El script de deploy del proyecto leerá `wallet/deploy.env` o
`MNEMONIC` del entorno. La address de los scripts y los policy IDs se copian al
README del repo.
