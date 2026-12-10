# Playbook de seguridad — Cardano DevX Hackathon

Objetivo: que el criterio **Security** (25% de la evaluación) sea una ventaja
demostrable, no una promesa. Todo lo de acá se puede mostrar en el README, en
los tests y en la entrevista.

Fuentes: Developer Portal (Security, Testing, Vulnerabilities), CIP-52,
`review-contract` (33 clases de exploit), ContractsLibrary specs, y pruebas
propias sobre Aiken 1.1.24 + stdlib 4.0.0.

---

## 1. Qué protege el modelo eUTxO y qué queda a tu cargo

**Protege por diseño:**

- Reentrancy: no existe llamada entre contratos a mitad de ejecución.
- Doble gasto: el ledger elimina el UTxO al consumirlo.
- MEV/front-running clásico: el tx nombra inputs y outputs exactos; o se
  ejecuta como se construyó, o falla entero.
- Seguridad de tokens nativos: no hay contrato ERC-20 que atacar.

**Queda a tu cargo:**

- Datum hijacking (output de continuación con datum manipulado).
- Doble satisfacción (un output satisface a varios validadores).
- Token forgery (minting policy mal autorizada).
- Resource exhaustion (loops/inputs sin cota, ExUnits).
- Locked value (fondos sin camino de salida).
- Bugs de diseño económico (redondeo, fees, incentivos, oráculos).

---

## 2. Threat model (llenar antes de escribir código)

Archivo: `docs/security/threat-model.md` (plantilla en
`prep/templates/security/threat-model.md`).

Mínimo:

1. **Activos**: ADA, tokens de protocolo, NFTs de estado, LP tokens, rewards.
2. **Roles**: usuario, LP, beneficiario, admin/arbiter, keeper, atacante.
3. **Trust assumptions**: qué claves existen, quién puede upgradear, qué pasa
   si el admin desaparece o es malicioso, qué oráculo se usa.
4. **Superficie**: validators (spend/mint/withdraw/publish), off-chain builders,
   frontend, provider, deploy.
5. **Invariantes**: propiedades que deben valer siempre (sección 3).
6. **Fuera de alcance**: lo que el protocolo no promete.

---

## 3. Invariantes que casi todo DeFi necesita

Escribir cada una como test (unitario o property). Si no se puede testear, no
es un invariante: es una intención.

1. **Conservación de valor**: la suma de outputs de script = inputs − retiros
   autorizados + depósitos autorizados. Nunca "confiar" en que el ledger lo
   hace por vos cuando hay fees/comisiones.
2. **Unicidad de estado**: existe exactamente un UTxO de estado por instancia,
   identificado por un state/beacon token (no por dirección).
3. **Continuidad de datum**: los campos inmutables (owner, política, deadline)
   no cambian; los mutables sólo cambian según la transición permitida.
4. **Autorización**: cada rama del redeemer exige la firma/credencial correcta,
   incluida la rama de fallback.
5. **No reutilización**: un mismo output no puede satisfacer dos inputs; cada
   output de continuación queda atado a su input (OutputReference o índice).
6. **Suministro**: el minting/burning sólo ocurre en las cantidades y con la
   autorización declaradas; el supply total se conserva.
7. **Tiempo**: los deadlines se evalúan contra `validity_range`, con la
   inclusividad correcta; no se puede actuar antes/después del límite.
8. **Progreso**: siempre existe al menos un camino válido para desbloquear los
   fondos (evitar locked value no intencional).
9. **Cota de recursos**: el peor caso de inputs/loops cabe en ExUnits y
   `maxTxSize`; un atacante no puede hacer DoS barato.
10. **Monotonicidad** (si aplica): contadores/saldos sólo se mueven en la
    dirección permitida y por la cantidad permitida.

---

## 4. Clases de ataque y cómo detectarlas

La checklist completa de 33 clases vive en la skill `review-contract`
(`references/vulnerability-checklist.md`). Resumen operativo:

### 4.1 Doble satisfacción (crítico)

- **Ataque**: un tx gasta 2 UTxOs del protocolo; cada validador ve el *mismo*
  output y ambos se dan por satisfechos.
- **Detección**: ¿el validador busca "algún output con X" sin atarlo al input?
- **Fix**: tag del output con el `OutputReference` del input, o un único input
  de script por tx, o índices input↔output validados.

### 4.2 Datum hijacking (crítico)

- **Ataque**: el output de continuación cambia `owner`/`policy`/`deadline`.
- **Detección**: ¿se valida el datum completo del output, o sólo que "hay un
  datum"?
- **Fix**: comparar todos los campos inmutables; validar transición de los
  mutables; fijar también la **dirección completa** del output.

### 4.3 Token forgery (crítico)

- **Ataque**: minting policy sin autorización, one-shot reutilizable, cantidad
  no acotada, parámetros no validados.
- **Detección**: ¿la policy depende de un UTxO único consumido? ¿valida todas
  las cantidades de la policy, no sólo un asset name?
- **Fix**: one-shot parameterizada por `OutputReference`; chequear supply por
  policy; decidir explícitamente si burn está permitido.

### 4.4 UTxO spoofing / state injection (alto)

- **Ataque**: crear un UTxO falso en la dirección del script con datum
  arbitrario y usarlo como estado.
- **Detección**: ¿el estado se identifica por token o sólo por dirección?
- **Fix**: state/beacon NFT en cada UTxO de estado; rechazar UTxOs sin el token.

### 4.5 Withdrawal / stake bypass (alto)

- **Ataque**: usar un withdrawal de otro script para satisfacer la lógica, o
  retirar rewards a una cuenta no autorizada.
- **Detección**: ¿se fija el `ScriptHash` del stake script? ¿se restringe el
  destino del withdraw?
- **Fix**: pin del hash y de la credencial; validar `withdrawals` completo.

### 4.6 Tiempo y validez (medio)

- **Ataque**: tx construido con un rango que satisface el deadline en el límite
  equivocado; inclusividad mal interpretada.
- **Detección**: ¿se usa `validity_range` o el slot actual? ¿lower vs upper?
- **Fix**: usar `interval`/`valid_before`/`valid_after` con la inclusividad
  documentada; test de borde exacto.

### 4.7 Value/asset confusion (medio)

- **Ataque**: output con otro policy/asset name, o lovelace insuficiente para
  min-ADA; dust attacks.
- **Detección**: ¿se compara el `Assets` completo o sólo el lovelace?
- **Fix**: comparar sets de assets exactos; permitir sólo los assets esperados;
  tests con asset name vacío/alternativo y con min-ADA.

### 4.8 Resource exhaustion / DoS (medio)

- **Ataque**: inputs no acotados, datum gigante, loops que agotan ExUnits.
- **Detección**: ¿el validador itera listas provistas por el atacante?
- **Fix**: acotar `inputs`/`reference_inputs` por token; mover cómputo
  off-chain; medir con `aiken bench`/`aiken check` y dejar margen.

### 4.9 Locked value (diseño)

- **Ataque/no-ataque**: fondos sin camino de salida (intencional o no).
- **Detección**: ¿existe rama de recuperación/cancelación? ¿quién puede usarla?
- **Fix**: definir recovery y testearlo; documentar si el lock es intencional.

### 4.10 Redondeo y aritmética (medio)

- **Ataque**: división entera que favorece al usuario, fees que se pierden,
  overflow (en Aiken los enteros son arbitrarios, pero el redondeo importa).
- **Fix**: definir rounding direction, tests de borde (0, 1, total-1, total),
  property test de conservación con fees.

---

## 5. Estrategia de tests (4 capas)

### Capa 1 — Unitarios por condición (boolean toggle)

Un test feliz con todas las condiciones `True`; un test `fail` por cada
condición puesta en `False`. La doc oficial lo llama *boolean-toggle pattern*.

```aiken
type Case {
  has_state_input: Bool,
  has_continuation: Bool,
  owner_signed: Bool,
  not_expired: Bool,
}

fn mock_tx(c: Case) -> Transaction { /* arma el tx según los booleanos */ }

test ok() { validator(mock_tx(Case { has_state_input: True, has_continuation: True, owner_signed: True, not_expired: True })) }

test fail_no_owner() fail {
  validator(mock_tx(Case { has_state_input: True, has_continuation: True, owner_signed: False, not_expired: True }))
}
```

### Capa 2 — Property-based testing (`aiken-lang/fuzz`)

```aiken
use aiken/fuzz
use cardano/fuzz as cfuzz

test prop_value_is_conserved(value via cfuzz.assets_with(cfuzz.lovelace())) {
  assets.is_zero(assets.add(value, assets.negate(value)))
}
```

`aiken add aiken-lang/fuzz --version v3.0.0`, después `aiken check` corre 100
iteraciones por propiedad y hace shrinking del contraejemplo.

### Capa 3 — Fixtures de transacción propias

`prep/templates/on-chain/lib/fixtures/mock.ak` (validado con stdlib 4.0.0).
Evita `mocktail`/`vodka`, que hoy no compila con stdlib v4. Permite construir
inputs/outputs/reference inputs/signers/validity/mint y testear el validador
como función pura.

### Capa 4 — End-to-end en devnet y preprod

- `just test` (Yaci): demuestra el ciclo build → sign → submit → confirm.
- Preprod: deploy real de los validadores + una tx feliz y una tx de falla
  documentadas con hash en el README.

---

## 6. Checklist de deploy seguro (preprod)

- [ ] `aiken fmt --check`, `aiken build`, `aiken check` en verde.
- [ ] Script hash y address calculados **después** del último cambio; pegados
      en el README junto con la red (`preprod`).
- [ ] Parámetros del validador documentados (qué se fijó y por qué).
- [ ] Policy IDs de tokens de estado/one-shot en el README.
- [ ] Tx de inicialización y tx de uso con hash + explorer link.
- [ ] Caso de falla rechazado on-chain (evidencia, no sólo test local).
- [ ] `CARDANO_NETWORK=preprod` en `.env`; provider key fuera del repo.
- [ ] Sin secretos en el historial (`gitleaks detect --no-git` + `git log -p`).
- [ ] `.env.example` completo y sin valores reales.
- [ ] Frontera: admin/upgrade keys documentadas; plan si se pierden.

---

## 7. CI mínimo

Plantilla: `prep/templates/ci.yml` (GitHub Actions).

- `aiken fmt --check`, `aiken build`, `aiken check`
- `just build`, `just test` (con Yaci si el runner lo soporta; si no, tests
  on-chain + off-chain y el devnet en local)
- `npm audit --omit=dev` (no bloqueante al principio)
- `gitleaks` para secretos

Script local: `scripts/security-check.sh`.

---

## 8. Cómo se ve en la evaluación

| Criterio | Evidencia concreta |
|---|---|
| Security | Threat model + invariantes + 33 clases revisadas + tests negativos + property tests + deploy preprod verificado |
| Technical execution | Validators chicos, tipos claros, fixtures reutilizables, CI verde |
| Completion | Demo end-to-end con caso feliz y caso de falla |
| Innovation | Una primitiva DeFi resuelta bien, con caso de uso real |
| Tools | `cardano-init` intacto, ContractsLibrary compuesto, MeshJS 2.x, Yaci |

En la entrevista de DX: mostrar el log (`docs/dx-log.md`) con el problema de
`vodka`/stdlib v4, la decisión de fixtures propias y el pipeline de seguridad.
Eso es exactamente el tipo de fricción que el hackathon quiere escuchar.

---

## 9. Recursos

- Security: <https://developers.cardano.org/docs/developers/curriculum/smart-contracts/security/>
- Vulnerabilidades: <https://developers.cardano.org/docs/developers/curriculum/smart-contracts/security/vulnerabilities/overview/>
- Testing: <https://developers.cardano.org/docs/developers/curriculum/smart-contracts/testing/>
- CIP-52 (audit best practices): <https://cips.cardano.org/cip/CIP-52>
- CTF: <https://developers.cardano.org/docs/developers/curriculum/smart-contracts/security/ctf/>
- ContractsLibrary: <https://github.com/input-output-hk/contracts-library>
- Skills: `review-contract`, `write-validator`, `optimize-validator`,
  `aiken-dex-security-audit`, `debug-transaction`
