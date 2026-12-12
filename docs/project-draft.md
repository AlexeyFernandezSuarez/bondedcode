# Tracción — proyecto (documento vivo)

> Última actualización: **10 dic 2026**. El repositorio se llama `bondedcode`
> por indicación del organizador; el producto es **Tracción**.

## 1. Contexto

- **Evento:** Cardano DevX Hackathon 2026 (Always True + Input Output).
- **Fechas:** 10 dic 12:00 UTC → 13 dic 18:00 UTC (hack); 14–15 dic (pitch).
- **Formato:** proyecto propio; “any DeFi idea qualifies”; las categorías son
  puntos de partida. El brief es **“Build a business, not a demo.”**
- **Criterios:** ejecución técnica, innovación, completitud, seguridad y uso de
  `cardano-init` + ContractsLibrary.
- **Participante:** Alexey Fernández Suárez, solo, 20 años de software,
  AI Engineering/Data Science, Python/JavaScript/SQL; sin experiencia previa en
  blockchain.
- **Inscripción:** kickoff form enviado el 10 dic (~13:00 UTC) con el repo
  `https://github.com/AlexeyFernandezSuarez/bondedcode`; el organizador confirmó
  que se puede mantener ese repo con el proyecto nuevo adentro.

## 2. El problema

Cardano tiene herramientas para **repartir tokens** (airdrops, claims, QR), pero
no un motor para **configurar una campaña de incentivos, atribuir el capital que
atrajo, contabilizar las recompensas de forma verificable y reportarla
públicamente**. La auditoría AlphaGrowth (septiembre 2026) lo marca como el gap
**§2.3 Advanced incentive campaign engine**, categoría E1 “Incentives & points”
con **28.8/100** (Ethereum 90, Sui 37.5) y **cero** motores de campaña y
atribución independientes en Cardano.

El resultado para un protocolo es liquidez mercenaria: paga incentivos, no puede
demostrar qué TVL atrajo ni justificar el gasto, y los usuarios venden la
recompensa inmediatamente.

## 3. La solución

**Tracción** es un motor de campañas de incentivos con recompensas vestidas.

1. El protocolo/DAO configura una campaña: asset y budget de recompensa,
   recompensa por participante, asset a lockear, monto, deadline de inscripción,
   lock y schedule de vesting.
2. El participante se enrola lockeando el asset. La campaña crea:
   - una **posición** con el principal lockeado (atribución de TVL on-chain);
   - un **UTxO de vesting lineal de ContractsLibrary** por la recompensa.
3. La recompensa se desbloquea linealmente; el participante reclama lo vestido y
   desbloquea el principal después del lock.
4. El owner cierra la campaña después del deadline y recupera el budget no
   asignado.
5. El dashboard público muestra TVL atribuido, recompensas asignadas, vestidas y
   reclamadas, y costo por TVL.

Las cuatro capacidades que la auditoría encontró ausentes quedan cubiertas:
**configuración de campaña, atribución on-chain, contabilidad verificable y
reporting público**.

## 4. Usuarios y propuesta de valor

| Usuario | Dolor | Valor |
|---|---|---|
| Protocolo/DAO con budget de incentivos | No sabe qué TVL atrajo su gasto; liquidez mercenaria | Campaña configurable, atribución on-chain, dashboard para justificar el gasto |
| Participante | Recompensas inmediatas que se diluyen; poca transparencia | Recompensa vestida, principal recuperable, posición visible on-chain |
| Observador/juez/analista | No puede auditar el gasto | Estado y vesting UTxOs públicos, contabilidad exacta |

## 5. Por qué ahora / por qué no es un clon

- La auditoría que usan los jueces lo marca como el **gap #1** y dice que **no
  existe ningún motor de la clase Merkl/Turtle Club en Cardano**.
- El slide #1 del kickoff es **“Vested reward campaigns (Vesting ·
  Event-triggered assets)”**.
- Merkl/Turtle existen en EVM; nuestro diferencial es **vesting + atribución
  on-chain del TVL + contabilidad verificable + reporting público**, y una
  implementación Cardano-native con ContractsLibrary.
- No competimos con DEXs, lending ni stablecoins: construimos la capa de
  incentivos que esos protocolos necesitan.

## 6. Modelo de negocio

- **Fee de campaña:** 2% del budget de la campaña (deducido al crear/fondear).
- **SaaS de analytics:** $99/mes por campaña o $499/mes por protocolo.
- **Partnerships de distribución:** fee por adquisición de usuarios fuera del
  ecosistema (fase 2).
- **Unit economics:** una campaña de $100k deja $2k de fee; 20 campañas/año =
  $40k+; 20 protocolos en SaaS = $120k ARR; costo marginal bajo.
- **Cliente inicial:** protocolos Cardano con incentivos activos (Minswap,
  Sundae, Liqwid, Indigo) y nuevos launches.

## 7. Arquitectura

```
on-chain/validators/campaign.ak   # campaña, posiciones, enroll, close, unlock
on-chain/validators/test_token.ak # token de recompensa dev (one-shot)
on-chain/validators/policy_nft.ak # NFT de campaña (one-shot, scaffold)
on-chain/validators/giftcard.ak   # ejemplo del scaffold (e2e devnet)

off-chain/src/campaign.ts         # scripts, datums, create/enroll/claim/unlock/close/status
off-chain/src/campaign-cli.ts     # CLI
off-chain/src/settings.ts         # deploy/update de Settings (ContractsLibrary)
off-chain/src/node.ts             # provider + wallet + persistencia

frontend/                         # dashboard Vite + React + MeshJS
blueprint/plutus.json             # contrato on-chain → off-chain
```

### ContractsLibrary

- **Reutilizado:** `linear_vesting` (validador + `lockParts`/`claimParts`),
  `Settings` (pause leído como reference input), `authorization.is_authorized`.
- **Nuevo:** el validador `campaign`, el off-chain de campaña, el dashboard y el
  token de prueba.

### Modelo de datos

Ver [`specs/features/002-vested-campaigns/spec.md`](../specs/features/002-vested-campaigns/spec.md)
y [`docs/security/threat-model.md`](security/threat-model.md).

## 8. Estado actual

- [x] Scaffold `cardano-init 0.6.1 --contracts-library`; primer commit intacto.
- [x] Validador `campaign.ak` + 41 tests propios; `aiken check` 54 checks, 0
      errores, 0 warnings.
- [x] Off-chain `campaign.ts` + `campaign-cli.ts`; typecheck/build verdes.
- [x] Settings de ContractsLibrary desplegado en preprod:
      tx `958ac6d312145f003f6cbb0048f93c2e833f92b84b00c05bd1fbc9e08f336609`.
- [x] Campaña CAMP3: create, enroll, claim, unlock y close en preprod.
- [x] Campañas DEMO22 (abierta), DEMO21 y DEMO20 (vestidas) para el dashboard.
- [x] Frontend compilando y cableado al dashboard (smoke test con wallet pendiente).
- [x] README con addresses/policy IDs/tx hashes.
- [x] Pack de submission ES/EN y pitch de rentabilidad.
- [ ] Entrevista grabada con Always True.

## 9. Timeline

| Fecha (UTC) | Argentina | Hito |
|---|---|---|
| 10 dic 12:00 | 09:00 | Apertura + kickoff |
| 10 dic 23:59 | 20:59 | Cierre del kickoff form (enviado) |
| 13 dic 18:00 | 15:00 | Submission (repo + SHA + frontend) |
| 14 dic | 14 dic | Pre-screening + preparación de pitch |
| 15 dic 18:00 | 15:00 | Pitch PDF para no shortlisted |
| 15 dic | 15 dic | Presentaciones shortlist |
| 20 dic 18:00 | 15:00 | Notificación de ganadores |
| 28 dic 12:00 | 09:00 | Verificación/reclamo de premio |

## 10. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Que el jurado lo vea como “clon de Merkl” | La auditoría pide explícitamente esta clase de motor; el diferencial es vesting + atribución on-chain + reporting; demo end-to-end |
| Tiempo (3 días, solo) | Reutilizar ContractsLibrary (vesting/Settings), el scaffold y el patrón de policy NFT; alcance acotado a un flujo |
| Library pre-release / no auditada | Versiones pinneadas; tests propios; documentar el riesgo |
| Pausa solo bloquea enrollments | Claims y unlocks siguen disponibles; documentado |
| Preprod inestable | Demeter + reintentos; devnet para iterar; tx hashes como evidencia |

## 11. Enlaces

- Repo: <https://github.com/AlexeyFernandezSuarez/bondedcode>
- Evento: <https://alwaystrue.io/hackathon>
- Pack: [`docs/submission-pack/`](submission-pack/)
- Spec: [`specs/features/002-vested-campaigns/`](../specs/features/002-vested-campaigns/)
