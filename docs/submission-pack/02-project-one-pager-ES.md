# Tracción — incentivos que se quedan

**Tagline:** *Campañas de incentivos con recompensas vestidas, atribución on-chain y contabilidad pública.*

## El problema

Los protocolos de Cardano gastan tokens en incentivos, pero no pueden:

- configurar una campaña como tal;
- atribuir on-chain el capital (TVL) que esa campaña atrajo;
- contabilizar de forma verificable cuánto se asignó, se vistió y se reclamó;
- reportarlo públicamente para justificar el gasto.

La auditoría **AlphaGrowth** (septiembre 2026) lo marca como el gap **§2.3
Advanced incentive campaign engine**: categoría **Incentives & points 28.8/100**
(Ethereum 90, Sui 37.5), con **cero** motores de campaña y atribución
independientes en Cardano. El resultado es liquidez mercenaria: se paga, no se
mide y no se puede defender el presupuesto.

## La solución

**Tracción** es el motor de campañas que falta:

1. El protocolo/DAO configura la campaña: asset y budget de recompensa,
   recompensa por participante, asset a lockear, monto, deadline, lock y
   schedule de vesting.
2. El participante se enrola lockeando el asset.
3. La campaña crea una **posición** con el principal (TVL atribuido on-chain) y
   un **UTxO de vesting lineal** de ContractsLibrary por la recompensa.
4. La recompensa se desbloquea con el tiempo; el participante reclama lo vestido
   y desbloquea el principal después del lock.
5. El owner cierra la campaña y recupera el budget no asignado.
6. El dashboard público muestra TVL atribuido, recompensas asignadas, vestidas
   y reclamadas, y **costo por TVL**.

Las cuatro capacidades que la auditoría encontró ausentes quedan cubiertas:
configuración, atribución on-chain, contabilidad verificable y reporting
público.

## Qué está on-chain

| Componente | Rol | Origen |
|---|---|---|
| `campaign` | Estado de campaña, posiciones, enroll, close, unlock | **Nuevo** (Aiken) |
| NFT de campaña | Identidad única; clave de atribución | `policy_nft` one-shot (scaffold) |
| `linear_vesting` | Recompensas vestidas | **ContractsLibrary**, reutilizado |
| `Settings` | Pause del protocolo | **ContractsLibrary** |
| `test_token` | Token de recompensa del demo | Herramienta dev |

## Por qué ahora / por qué no es un clon

- La auditoría que usan los jueces pide explícitamente esta clase de motor y
  dice que **no existe ninguno en Cardano**.
- El slide #1 del kickoff es **“Vested reward campaigns (Vesting ·
  Event-triggered assets)”**.
- Merkl/Turtle existen en EVM; nuestro diferencial es **vesting + atribución
  on-chain del TVL + contabilidad verificable + reporting público**, con una
  implementación Cardano-native sobre ContractsLibrary.
- No competimos con DEXs, lending ni stablecoins: somos la capa de incentivos
  que esos protocolos necesitan.

## Modelo de negocio

- **2% del budget de la campaña** (fee de campaña).
- **SaaS de analytics:** $99/mes por campaña o $499/mes por protocolo.
- **Partnerships de distribución** (fase 2).
- Unit economics: una campaña de $100k deja $2k; 20 campañas/año = $40k+; 20
  protocolos en SaaS = $120k ARR; costo marginal bajo.
- Cliente inicial: protocolos Cardano con incentivos activos (Minswap, Sundae,
  Liqwid, Indigo) y nuevos launches.

## Seguridad

- NFT de campaña único y requerido; configuración inmutable.
- `allocated + reward_per_user <= budget`; el estado guarda exactamente
  `budget - allocated`.
- Solo el owner cierra, y solo después de `end`.
- Solo el participante desbloquea, y solo después de `unlock_at`.
- El UTxO de vesting debe coincidir en asset, monto, beneficiario, locker y
  schedule.
- Un position y un vesting por enrollment; close preserva el NFT.
- Tests: 32 unitarios del validador + 39 checks de `aiken check` + e2e devnet.

## Demo

Crear campaña → enrolar (lock 5 ADA) → ver TVL/recompensa vestida en el
dashboard → reclamar lo vestido → desbloquear el principal → cerrar la campaña →
pausar Settings y mostrar que bloquea nuevos enrollments sin bloquear claims.

## Equipo

**Alexey Fernández Suárez** — solo. 20 años en software; AI Engineering y Data
Science; Python/JavaScript/SQL. Nuevo en Cardano; construido con el tooling
oficial (Aiken, MeshJS, ContractLibrary, Yaci).

## Enlaces

- Repo: <https://github.com/AlexeyFernandezSuarez/bondedcode>
- Evento: <https://alwaystrue.io/hackathon>

> Prototipo de testnet. No es un producto regulado ni asesoría financiera.
