# MCP servers para el stack del concurso — evaluación

OpenCode soporta MCP (`mcp.servers` en `opencode.json`). La pregunta correcta no
es "¿hay un MCP de Cardano?" sino "¿aporta algo que no cubran el SDK, el CLI y
las skills, sin agregar superficie de ataque ni contexto?".

Fecha de evaluación: **8 dic 2026**.

## Resumen

**No instalamos ningún MCP de Cardano para el hackathon.** Los candidatos o son
de mainnet, o firman transacciones con seed phrase, o no entienden Aiken/Plutus,
o son proyectos de 0–3 estrellas sin auditar. Lo que ya tenemos (MeshJS +
Blockfrost/Demeter + `cardano-cli` + 19 skills) cubre el flujo completo y es
verificable.

Si en algún momento hace falta uno, el orden de preferencia es:

1. **`aiken-mcp`** (local, read-only) — el más alineado con Aiken.
2. **`koios-mcp`** (read-only, preprod) — consultas de cadena, si se consigue
   token de Koios.
3. Nada más. Evitar los MCP de wallet/firma.

## Candidatos evaluados

### 1. `aiken-mcp` (geofflittle) — el más interesante, no instalado

- **Qué hace:** `aiken_check` (diagnósticos, tests, mem/cpu, % del límite),
  `aiken_build`, `aiken_fmt`, `aiken_new`, hover/completions/definition vía LSP,
  blueprint CIP-57, UPLC, búsqueda en un corpus de Aiken (stdlib, SundaeSwap,
  Anastasia Labs, etc.), docs y explicación de errores.
- **Pros:** local, read-only, entiende Aiken de verdad; el LSP y el corpus son
  un plus sobre `aiken check` por shell.
- **Contras:** 0 estrellas, hay que compilarlo con Rust (`cargo install`), y
  agrega ~13 tools al contexto. Para 4 días de hackathon, el costo/beneficio no
  cierra: el agente ya corre `aiken check/build/fmt` y lee las docs.
- **Cuándo sí:** si el equipo va a escribir validadores grandes y quiere
  hover/definición dentro del agente. Instalarlo **pineado a un commit**.

### 2. `koios-mcp` (michaeljfazio) — read-only, 95 tools

- **Qué hace:** 95 endpoints de Koios: tip, bloques, txs, UTxOs, addresses,
  assets, pools, governance, scripts, CBOR, submit.
- **Pros:** soporta **preprod** (`KOIOS_NETWORK=preprod`); read-only salvo
  submit; útil para evidencia e inspección.
- **Contras:** 3 estrellas, 95 tools inflan el contexto; Koios en 2026 pide
  token para uso cómodo (nos devolvió 403 sin token); ya tenemos
  `BlockfrostProvider`/`U5CProvider` y `cardano-cli` para lo mismo.
- **Cuándo sí:** si aparece un reto de indexación/consulta intensiva y
  conseguimos token de Koios.

### 3. `lidonation/Cardano-mcp` — 39 tools, prometedor pero inmaduro

- **Qué hace:** UTxOs, assets nativos, smart contracts, indexers, gobernanza
  CIP-1694; declara soporte de redes y Blockfrost.
- **Contras:** 2 estrellas, sin auditoría, requiere build propio y un
  `BLOCKFROST_PROJECT_ID`; no hay evidencia de soporte real de Aiken/preprod
  más allá del README.
- **Veredicto:** no para producción; si se prueba, en una rama aparte.

### 4. `@indigoprotocol/cardano-mcp` — **no usar**

- **Qué hace:** 6 tools de wallet (addresses, UTxOs, balances, stake, ADA
  Handles, submit).
- **Problema:** pide **seed phrase**, firma y envía sin gate de aprobación
  propio, asume **mainnet**, y no soporta scripts/Aiken. Las propias skills del
  ecosistema dicen: no usar MCP para testnet ni Plutus.
- **Riesgo:** una seed phrase en un proceso MCP + un agente = superficie que no
  necesitamos para un hackathon.

### 5. Context7 / docs MCP

- **Qué hace:** documentación actualizada de librerías.
- **Contras:** nuestras skills ya traen docs de Cardano Foundation, MeshJS 2.x y
  Aiken; y `webfetch` cubre el resto. No agrega nada crítico.
- **Cuándo sí:** si se trabaja con muchas librerías fuera del stack.

## Cómo se vería la config (si se decide sumar uno)

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "aiken": {
        "type": "local",
        "command": ["aiken-mcp"],
        "disabled": true
      },
      "koios": {
        "type": "local",
        "command": ["node", "/ruta/koios-mcp/dist/index.js"],
        "environment": {
          "KOIOS_NETWORK": "preprod",
          "KOIOS_API_KEY": "{env:KOIOS_API_KEY}"
        },
        "disabled": true
      }
    }
  }
}
```

`disabled: true` deja la config lista sin conectar ni consumir contexto. Se
activa cuando el reto lo justifique.

## Alternativa sin MCP: LSP de Aiken

Aiken trae language server propio. Si usás VS Code/Cursor, la extensión de
Aiken da hover, completions, diagnósticos y formatting sin MCP ni tools extra.
Para el agente, `aiken check` + `aiken fmt --check` por shell ya es el loop
correcto.

## Decisión

- **Ahora:** cero MCP nuevos. El entorno queda lean y verificable.
- **Si un reto lo pide:** `aiken-mcp` local y read-only, o `koios-mcp` en
  preprod, ambos deshabilitados por defecto y sin claves de firma.
- **Nunca:** MCP con seed phrase, mainnet por defecto, o que firme sin
  confirmación explícita.
