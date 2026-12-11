# 03 — Arquitectura y seguridad

## 1. Vista general

Tracción es un motor de campañas de incentivos con recompensas vestidas. El
protocolo configura una campaña; el participante lockea un asset; la campaña
crea una posición (TVL atribuido) y un UTxO de vesting lineal de
ContractsLibrary por la recompensa; el participante reclama lo vestido y
desbloquea el principal; el owner cierra y recupera el budget no asignado.

```
┌─────────────────────────────── Cardano preprod ───────────────────────────────┐
│                                                                              │
│  campaign script (Aiken)                                                      │
│   ├── Campaign UTxO  ── datum: config + budget/allocated/participants + NFT   │
│   └── Position UTxO  ── datum: campaign id + user + lock asset/amount + time  │
│                                                                              │
│  linear_vesting script (ContractsLibrary)                                     │
│   └── Vesting UTxO   ── beneficiary + locker + reward bundle + schedule       │
│                                                                              │
│  Settings script (ContractsLibrary, precompiled in @contracts-library/meshjs) │
│   └── Settings UTxO  ── { pause_protocol }  (read as reference input)         │
│                                                                              │
│  policy_nft script (one-shot) ── campaign NFT, unique campaign identity       │
│  test_token script (one-shot) ── demo reward token                            │
└──────────────────────────────────────────────────────────────────────────────┘
             ▲                    ▲                         ▲
             │                    │                         │
      MeshJS off-chain      Vite/React dashboard     ContractsLibrary
      (create/enroll/       (TVL, allocated,        (lockParts / claimParts /
       claim/unlock/close)   vested, claimed)        Settings builders)
```

## 2. Contratos: reutilizado vs nuevo

### Reutilizado (ContractsLibrary, sin modificar)

- `contracts_library/vesting/linear` — validador de vesting lineal y sus
  builders off-chain `lockParts` / `claimParts`. El schedule y el remainder son
  los de la librería; no reimplementamos la lógica.
- `contracts_library/settings` — validador tipado de Settings, desplegado con
  `@contracts-library/meshjs`; la campaña lee `pause_protocol` como reference
  input.
- `contracts_library/authorization.is_authorized` — autorización pluggable
  key/script para owner y participantes.

### Nuevo

- `on-chain/validators/campaign.ak` — estado de campaña, posiciones, enroll,
  close, unlock y las invariantes.
- `off-chain/src/campaign.ts` — parameterización, datums, transacciones,
  status.
- `off-chain/src/campaign-cli.ts` — CLI.
- `frontend/` — dashboard y acciones.
- `on-chain/validators/receipt.ak` — NFT de recibo por (campaña, credencial).
  El validador de campaña lo exige en la posición al inscribirse y exige
  quemarlo al desbloquear; la unicidad la impone el conjunto `enrolled`.
- `on-chain/validators/test_token.ak` — token de recompensa del demo (one-shot).

### Scaffold

- `on-chain/validators/giftcard.ak` — ejemplo del `cardano-init`; se mantiene
  porque `just test` corre el e2e del devnet.
- `on-chain/validators/policy_nft.ak` — política one-shot del scaffold,
  reutilizada para el NFT de campaña.

## 3. Modelo de datos

```aiken
pub type CampaignDatum {
  owner: Credential,
  nft_policy: PolicyId, nft_name: AssetName,
  reward_policy: PolicyId, reward_name: AssetName,
  reward_per_user: Int,
  budget: Int, allocated: Int, participants: Int,
  lock_policy: PolicyId, lock_name: AssetName,
  lock_amount: Int, lock_until: Int,
  vest_start: Int, vest_end: Int, vest_recovery: Int,
  end: Int,
}

pub type PositionDatum {
  campaign_nft_policy: PolicyId, campaign_nft_name: AssetName,
  user: Credential,
  lock_policy: PolicyId, lock_name: AssetName,
  lock_amount: Int, unlock_at: Int,
}

pub type CampaignState { Campaign(CampaignDatum) Position(PositionDatum) }
pub type CampaignRedeemer { Enroll { user: Credential } Close Unlock }
```

Tiempos en **milisegundos POSIX**. `end <= vest_start < vest_end <
vest_recovery` y la inscripción debe terminar antes de `end` y de `lock_until`.

## 4. Flujos

### Crear campaña
1. El owner elige el seed UTxO y el nombre de la campaña.
2. La one-shot policy mintea el NFT de campaña.
3. Se crea el UTxO de campaña en el script address con el budget de recompensa,
   el NFT y el datum.

### Enrollar
1. El participante firma (o autoriza con script).
2. Se gasta el UTxO de campaña; se lee Settings como reference input y se exige
   `pause_protocol = false`.
3. Se crea:
   - el UTxO de campaña actualizado (`allocated += reward`, `participants += 1`,
     mismo config y NFT, reward restante exacto);
   - el `Position` UTxO con el principal lockeado;
   - el `Vesting` UTxO de ContractsLibrary con la recompensa y el schedule.
4. El validador exige exactamente una posición y un vesting por enrollment.

### Reclamar
1. El participante usa `claimParts` de ContractsLibrary con el UTxO de vesting.
2. El validador de la librería calcula lo vestido y devuelve el remainder al
   script.

### Desbloquear
1. Después de `unlock_at`, el participante gasta el `Position`.
2. El principal va al participante; el validador exige su autorización.

### Cerrar
1. Después de `end`, el owner gasta el UTxO de campaña.
2. El owner recibe el budget restante y el NFT; las posiciones y vestings
   existentes siguen válidos.

## 5. Invariantes

- **I1** El UTxO de campaña lleva exactamente un NFT de campaña; el NFT es
  único y se preserva en cada transición; solo `Close` lo mueve al owner.
- **I2** En `Enroll`, todos los campos de configuración son inmutables; solo
  cambian `allocated` y `participants`.
- **I3** `allocated + reward_per_user <= budget`; el estado guarda exactamente
  `budget - allocated`.
- **I4** `Enroll` requiere la credencial del participante (firma o withdraw-0
  de script).
- **I5** Exactamente una posición y un vesting por enrollment; el vesting
  coincide en asset, monto, beneficiario, locker y schedule.
- **I6** Solo el owner cierra, y solo en/después de `end`.
- **I7** Solo el participante desbloquea, y solo en/después de `unlock_at`.
- **I8** `pause_protocol = true` bloquea nuevos enrollments; claims y unlocks
  siguen disponibles.
- **I9** Campaña y posición son variantes distintas del datum en el mismo script;
  cada redeemer acepta solo su variante.
- **I10** Sanidad temporal: `end <= vest_start < vest_end < vest_recovery`; la
  inscripción es estrictamente anterior a `end` y `lock_until`.

## 6. Amenazas y mitigaciones

| Amenaza | Impacto | Mitigación | Test |
|---|---|---|---|
| UTxO de campaña falso sin NFT | Drain falso / dashboard confundido | NFT requerido; one-shot | `fail_enroll_without_nft`* |
| Cambiar config en enroll | Redirigir recompensas | Igualdad de registro completo `{ ..c, allocated, participants }` | `fail_enroll_wrong_*` |
| Sobre-asignación | Prometer más que el budget | `allocated + reward_per_user <= budget` + balance exacto | `fail_enroll_budget_exhausted` |
| Doble asignación | Dos recompensas por un lock | `list.count` de posición y vesting == 1 | `fail_enroll_wrong_lock_amount` |
| Vesting incorrecto | Recompensa a otra persona/asset/tiempo | Igualdad exacta de `VestingDatum` y monto | `fail_enroll_wrong_vesting_beneficiary` |
| Enroll no autorizado | Suplantar al participante | `is_authorized(user, ...)` | `fail_enroll_without_user_signature` |
| Enroll tardío | Diluir la campaña | `is_entirely_before(validity_range, end/lock_until)` | `fail_enroll_after_end` |
| Bypass de pausa | Enrollar pausado | Settings reference input + `!pause_protocol` | `fail_enroll_paused` |
| Close temprano | Cortar la ventana | `is_entirely_after(validity_range, end - 1)` | `fail_close_before_end` |
| Close ajeno | Robo del budget | `is_authorized(owner, ...)` | `fail_close_wrong_owner` |
| Unlock temprano | Principal antes del lock | `is_entirely_after(validity_range, unlock_at - 1)` | `fail_unlock_before_time` |
| Unlock ajeno | Robo del principal | `is_authorized(p.user, ...)` + output al user | `fail_unlock_wrong_user` |
| Confusión redeemer/datum | `Unlock` sobre campaña | `expect Campaign(c)` / `expect Position(p)` | `fail_enroll_with_position_datum` |
| Spoof de Settings | Pausa falsa | Policy + token name como parámetros; NFT leído por la librería | tests de Settings |
| Duplicar NFT | Dos estados | Unicidad del ledger + estado con exactamente 1 NFT | `fail_enroll_without_nft`* |
| Min-ADA / redondeo | Principal menor al pactado | `>= lock_amount`; cantidades exactas de reward | `fail_enroll_wrong_lock_amount` |

\* Cubierto por los tests del validador o por los tests de Settings de la
librería.

## 7. Tests y evidencia

- `on-chain/validators/receipt.ak`: **6 tests** (mint, burn, binding a la campaña, autorización, cantidad).
- `on-chain/validators/campaign.ak`: **41 tests** (happy: enroll, close, close
  con asignaciones, unlock; negativos: pausa, sin firma, después de `end`,
  budget agotado, lock incorrecto, vesting con beneficiario incorrecto, datum
  incorrecto, close antes de `end`, close con owner incorrecto, unlock antes de
  tiempo, unlock con user incorrecto).
- `aiken check`: **54 checks, 0 errores, 0 warnings**.
- `just test`: incluye el e2e del devnet del scaffold.
- Evidencia de preprod: ver tabla en el README (se completa con la corrida
  final).

## 8. Despliegue preprod

| Item | Valor |
|---|---|
| Red | preprod |
| Settings launch tx | `958ac6d312145f003f6cbb0048f93c2e833f92b84b00c05bd1fbc9e08f336609` |
| Settings state | `pause_protocol = false` |
| Campaign script address | `addr_test1wpkqlugv7767wlvjc9q3gtqcgnuuc2fyx8emc08cltzs2zcd4p83p` |
| Active campaign (DEMO) | `378c0bdc404243789174e5b061ff743db50f6bc156b3029c06096d1c44454d4f` |
| DEMO create / enroll tx | `69f695ae…04b8` / `ec07dd6c…2104` |
| Reward token (TIDE) policy | `28e2a1936c7be1c9aee0de18bcd65671f60db520d72f59e590cfd0bf` |
| Lock token (LOCK) policy | `483126afd0064c940833bf272e336cb5a1bff2d439c47864dad77a03` |
| CAMP3 lifecycle tx | create `f42af6c4…334f`, enroll `14391045…e373`, claim `b6a9ffd8…83b0`, unlock `eff1c6df…379d`, close `5034a784…1e84` |

## 9. Limitaciones y riesgos residuales

- El owner elige los términos y puede cerrar después de `end`; el dashboard los
  hace públicos antes del enrollment.
- `pause_protocol` solo bloquea enrollments; claims/unlocks siguen abiertos por
  diseño.
- El dashboard lee preprod vía Demeter/Blockfrost; un indexer malicioso podría
  mostrar datos stale, pero las transacciones se verifican on-chain.
- `contracts-library-aiken v0.1.0` y `@contracts-library/meshjs 0.2.0` son beta
  y no auditados; versiones pinneadas.
- No hay verificación formal; las invariantes están testeadas, no probadas.
- Solo preprod; no mainnet, sin auditoría.
