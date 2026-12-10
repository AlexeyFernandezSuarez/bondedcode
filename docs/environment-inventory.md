# Inventario del entorno — Cardano DevX Hackathon

Estado al **10 dic 2026**. Todo lo marcado ✅ fue probado en esta máquina, no
sólo instalado.

## 1. Base de ejecución

| Herramienta | Versión | Dónde | Estado | Para qué |
|---|---|---|---|---|
| Windows 11 + Git Bash | — | host | ✅ | edición y comandos |
| WSL2 Ubuntu 26.04 | — | host | ✅ | entorno canónico Linux |
| Docker Desktop | 29.2.1 | host | ✅ corriendo | Yaci, cardano-cli, gitleaks |
| Node.js | 22.22.1 | WSL | ✅ | off-chain, frontend, Yaci CLI |
| npm | 11.21.3 | WSL | ✅ | clon limpio sin bug de rollup |
| Node.js | 24.22.1 | Windows | ✅ | alternativa de edición |
| Git | 2.56 / 2.53 | Win/WSL | ✅ | repos |
| GitHub CLI | 2.102 | Windows | ✅ | crear repo público el 10 dic |

## 2. Cadena y smart contracts

| Herramienta | Versión | Estado | Para qué |
|---|---|---|---|
| `cardano-init` | 0.6.1 | ✅ WSL (`--contracts-library`); 0.6.0 opcional en Windows | genera el monorepo del concurso |
| `aiken` | 1.1.24 | ✅ Win + WSL | validadores, build, check, fmt |
| `just` | 1.59.0 | ✅ Win + WSL | `just build/test/frontend` |
| Yaci DevKit | 0.12.0 (npm, WSL) | ✅ e2e validado | devnet local + indexer + faucet |
| `cardano-cli` | 11.2.3 (Docker) | ✅ validado | claves, addresses, policy IDs, CBOR |
| ContractsLibrary Aiken | v0.2.0 | ✅ compila con el scaffold | vesting, DAO, smart wallet, settings, CIP-113 |
| `@contracts-library/meshjs` | 0.2.0 (npm) | ✅ compatible (peer Mesh 2.x) | builders off-chain de ContractsLibrary |
| `aiken-lang/fuzz` | v3.0.0 | ✅ 4 property tests en verde | property-based testing |
| Fixtures propias | `prep/templates/.../mock.ak` | ✅ | transacciones mock sin `vodka` |
| MeshJS | 2.0.1 | ✅ scaffold + build | `TxBuilder`, wallets, providers, frontend |
| Frontend starter | Vite 7 + React 19 + Mesh 2.0.1 | ✅ `npm run build` | requisito de app del concurso |

**Decisión deliberada: no instalamos Plinth/Plutus ni un nodo completo.**
- El stack del concurso es Aiken (cardano-init + ContractsLibrary Aiken).
- Plinth requiere GHC/Haskell y no aporta al requisito; Aiken ya cubre Plutus V3.
- `cardano-node` completo sincroniza cientos de GB y no hace falta: Yaci cubre
  el devnet y Blockfrost/Demeter cubren preprod. Sí usamos su imagen para
  `cardano-cli`.

## 3. Providers de preprod

| Provider | Estado | Cómo se usa | Nota |
|---|---|---|---|
| Demeter Blockfrost (preprod) | ✅ probado con `BlockfrostProvider` | `DEMETER_BLOCKFROST_PREPROD_URL_2` (key embebida en host) | gratis 7 días, expira **15 dic 2026** |
| Demeter UTxO RPC (preprod) | ✅ probado con `U5CProvider` | URL + header `dmtr-api-key` | segunda vía independiente |
| Blockfrost oficial | soportado, falta key | `VITE_BLOCKFROST_PROJECT_ID` | crear cuenta free preprod |
| Koios | soportado, requiere token | `VITE_KOIOS_TOKEN` / `KoiosProvider("preprod", token)` | en 2026 ya no es anónimo |
| Yaci local | ✅ | `VITE_INDEXER_URL` | sin key, sólo devnet |

El proyecto Demeter queda **sin reclamar** hasta que lo hagas:
- Claim: `https://console.demeter.run/claim/...` (está en `.env.demeter`).
- Código: **7FXA-2M3V**.
- Expira: **15 dic 2026 14:51 UTC** (después del cierre del hackathon).
- `.env.demeter` está en `.gitignore`; **nunca** se commitea.

## 4. Seguridad

| Herramienta | Estado | Para qué |
|---|---|---|
| `gitleaks` | 8.30.1 (Windows) | escaneo de secretos |
| `scripts/security-check.sh` | ✅ | gate: fmt + build + check + secretos |
| `scripts/add-security-libs.sh` | ✅ | agrega fuzz + ContractsLibrary + fixtures a un scaffold nuevo |
| `prep/templates/security/` | ✅ | threat model + reporte de auditoría |
| `prep/templates/ci.yml` | ✅ | CI de GitHub con tests y gitleaks |
| Skill `review-contract` | ✅ | checklist de 33 clases de exploit eUTxO |
| Skill `aiken-dex-security-audit` | ✅ | auditoría adversarial específica de DEX |
| Skill `optimize-validator` | ✅ | ExUnits, tamaño de script |
| Skill `debug-transaction` | ✅ | errores de tx en preprod |
| `docs/security-playbook.md` | ✅ | invariantes, ataques, estrategia de tests |
| `docs/tooling-decisions.md` | ✅ | decisiones y descartes (vodka, cardano-node) |

## 5. Skills de agente instaladas (19)

**Cardano / concurso**
`cardano-devx-hackathon` (propia) · `cardano-context` · `write-validator` ·
`review-contract` · `optimize-validator` · `explain-eutxo` · `design-token` ·
`suggest-tooling` · `scaffold-project` · `setup-devnet`

**MeshJS 2.x oficiales**
`mesh-wallet` · `mesh-transaction` · `mesh-core-cst` · `mesh-tx-builder-migration`

**Transacciones / chain**
`build-transaction` · `connect-wallet` · `query-chain` · `debug-transaction`

**Seguridad específica**
`aiken-dex-security-audit`

## 6. Lo que falta y depende de vos

1. **Luma** — inscripción **confirmada por email**. ✅
2. **Faucet preprod** — completado: 10.000 tADA. ✅
3. **Demeter** — los puertos funcionan hasta el **15 dic**; el claim está
   bloqueado porque el signup de Auth0 está cerrado (“inscripciones agotadas”).
   No hace falta reclamar para el hackathon. Si se necesita después del 15 dic,
   crear una cuenta free de Blockfrost (preprod) o pedir acceso al free tier de
   Demeter.
4. **Blockfrost oficial** — opcional; Demeter ya cubre reads/submit. Si se
   quiere una key propia, crear cuenta free preprod.
5. **Eternl** — para la demo de frontend: instalar extensión, importar la seed
   de `wallet/deploy.env` o crear una wallet nueva, y pasar a red Preprod.
6. **Equipo** — definido como **Solo** en Luma.
7. **Repo público** — se crea el 10 dic después de las 12:00 UTC con
   `scripts/start-hackathon.sh` (el primer commit debe ser el scaffold).

### Wallet de deploy (ya creada y fondeada)

- Address preprod:
  `addr_test1qpz4j35gpgjnve6n8hrq6wlfs94jwpgpstv0hfeawfmhd3dwr57f29aapfq0d55m9p6cnzp900rx265mjr2zfzsqqukqkpfgv3`
- Seed: `wallet/deploy.env` (0600, gitignored). **Nunca** se comparte.
- Saldo: **10.000 ADA** (faucet preprod, 8 dic 2026).
- Faucet tx: `e57cd1d7b8132be92125e7d4a48edd26942761aa9b352cec830ed4f6a8356b5e`
- Smoke test preprod (1 ADA a sí misma):
  `46f863419d1e594c59cbda8a5287086b65aa78b1f7f882c20cb27639e27e43aa`
- Verificación: `node scripts/wallet-balance.mjs`.
- Repetir smoke test: `bash scripts/preprod-send-wsl.sh`.

## 7. Comandos rápidos

```bash
# entorno
wsl -d Ubuntu-26.04 -- bash /mnt/d/work/projects/devx-hackaton-2026/scripts/verify-env.sh

# pipeline completo con seguridad (en WSL, dentro del proyecto generado)
bash scripts/security-check.sh --full

# proveedor Mesh contra Demeter
bash scripts/probe-provider-wsl.sh

# cardano-cli opcional (Docker)
bash scripts/cardano-cli.sh --version

# frontend template (build de prueba)
bash scripts/verify-frontend.sh

# 10 dic, después de las 12:00 UTC
bash scripts/start-hackathon.sh <proyecto> <usuario>/<repo>
```

## 8. Mapeo a los objetivos del concurso

| Requisito / criterio | Herramienta |
|---|---|
| Smart contract | Aiken + ContractsLibrary |
| App usable | frontend Vite + React + MeshJS |
| Deploy preprod | MeshJS + Blockfrost/Demeter + `cardano-cli` |
| `just build` / `just test` | scaffold + Yaci + npm 11 |
| Tests propios | Aiken tests + fuzz + fixtures |
| Seguridad | review-contract + playbook + CI + gitleaks |
| DX interview | `docs/dx-log.md` + `docs/tooling-decisions.md` |
| Repo válido | `scripts/start-hackathon.sh` (primer commit pristine) |

## 9. MCP

Evaluación completa en `docs/mcp-options.md`. Resumen: **no instalamos MCP de
Cardano**. Los candidatos son de mainnet, manejan seed phrases, no entienden
Aiken, o son proyectos sin auditar. El flujo ya está cubierto por MeshJS +
Blockfrost/Demeter + `cardano-cli` + skills. Si un reto lo justifica, el único
candidato razonable es `aiken-mcp` local y read-only.
