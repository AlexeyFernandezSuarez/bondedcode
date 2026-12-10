# Decisiones de tooling

Registro de qué instalamos, qué descartamos y por qué. Sirve para la entrevista
de DX y para no repetir pruebas.

## `cardano-node` (IntersectMBO) — **no lo instalamos**

Repo: <https://github.com/IntersectMBO/cardano-node> (Apache-2.0, 3.1k stars).

**Qué es:** el nodo completo de Cardano (integra consensus + ledger + networking)
y el origen de `cardano-cli`, `cardano-submit-api`, etc.

**Conclusión:** no hace falta correr un nodo para el hackathon.

| Necesidad | Qué usamos | Por qué no el nodo |
|---|---|---|
| Cadena local con faucet | Yaci DevKit | Levanta nodo + indexer + faucet en Docker en segundos. Un nodo preprod tarda horas/días y ocupa cientos de GB. |
| Datos y envío en preprod | MeshJS + Blockfrost/Koios | El provider abstrae UTxOs, params y submit. |
| Claves, policy IDs, script addresses, CBOR | `cardano-cli` en Docker | Sólo el CLI, sin sincronizar la cadena. |
| Reproducir un tx / debug de ledger | `cardano-cli` + evidencia del explorer | Suficiente para el alcance del concurso. |

**Dónde sí es útil el repo:**
- Es la fuente canónica de `cardano-cli` (el wrapper `scripts/cardano-cli.sh`
  usa su imagen oficial `ghcr.io/intersectmbo/cardano-node`).
- Referencia de semántica de ledger/CBOR cuando un tx falla raro.
- `cardano-submit-api` si un provider falla al enviar (no lo necesitamos hoy).

**Versión validada:** `cardano-cli 11.2.3.0` desde la imagen `:latest`
(entrypoint `cardano-cli`). El release más reciente del repo es 11.1.3.

**Windows:** el release trae un zip win-amd64 de ~486 MB, pero correr el nodo
nativo en Windows no es el camino soportado para desarrollo. Preferimos Docker.

## `vodka` / `mocktail` — **descartado**

`sidan-lab/vodka` 0.1.23 es la librería que recomienda la doc de testing para
armar transacciones mock (`mocktail_tx()`). **No compila con `stdlib v4.0.0`**
(la que usa `cardano-init`): importa `cardano/assets.{Value}`, tipo que en v4
pasó a llamarse `Assets`.

- No hay release nuevo (último tag 0.1.23, feb 2026) ni rama con el fix.
- Solución: `prep/templates/on-chain/lib/fixtures/mock.ak`, un fixture propio
  sin dependencias, validado con Aiken 1.1.24 + stdlib 4.0.0.

## `aiken-lang/fuzz` — **instalado**

v3.0.0. Property-based testing nativo: `test prop_x(v via fuzz.int())` corre
100 iteraciones y hace shrinking del contraejemplo. `cardano/fuzz` genera
`Input`, `Output`, `Address`, `Assets`, `VerificationKeyHash`, etc. Validado en
el rehearsal: 2 propiedades, 100 iteraciones cada una, en verde.

## `input-output-hk/contracts-library-aiken` — **instalado**

v0.2.0 (tag con `v`), compilador Aiken v1.1.24 y stdlib v4.0.0: compatible
exacto con el scaffold. Módulos bajo `contracts_library/` (vesting, DAO,
settings, smart wallet, CIP-113, upgradeability). Es pre-release y **no está
auditada**: si la usamos, hay que decirlo en el README.

Off-chain: `@contracts-library/meshjs@0.2.0` (ESM-only, Node ≥22,
peer `@meshsdk/core ^2.0.0` y `@meshsdk/core-cst ^2.0.0`) — compatible con el
scaffold (`@meshsdk/core 2.0.1`).

## `@meshsdk/core` 2.0.1 — **el scaffold ya lo trae**

La API nueva es `TxBuilder` (no el `MeshTxBuilder` fluent, deprecado). Las
skills `mesh-wallet`, `mesh-transaction`, `mesh-core-cst` y
`mesh-tx-builder-migration` documentan esta versión.

## `cardano-cli` — **opcional, vía Docker**

`scripts/cardano-cli.sh` monta el cwd en `/work` y ejecuta
`cardano-cli` con `--entrypoint`. Sirve para comandos offline (keys, addresses,
policy IDs, script hash). No requiere instalar GHC ni sincronizar nada.
