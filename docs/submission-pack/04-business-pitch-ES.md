# 04 — Pitch de negocio y rentabilidad

## 1. La oportunidad en una frase

Cardano tiene protocolos que **gastan tokens en incentivos** pero no tienen la
infraestructura para **medir, atribuir y reportar** ese gasto. Tracción es el
motor que convierte ese gasto en una campaña medible: recompensas vestidas,
TVL atribuido on-chain y un dashboard público. Cobramos por campaña y por
analytics.

## 2. El problema (y por qué duele)

- La auditoría **AlphaGrowth** (sept. 2026) puntúa Cardano **51.3/100**; la
  categoría **Incentives & points** es la más baja: **28.8/100** (Ethereum 90,
  Sui 37.5).
- Encuentra cuatro herramientas que reparten tokens, pero **ningún motor** con
  configuración de campaña, atribución on-chain, contabilidad verificable y
  reporting público. **Cero** motores de campaña/atribución en Cardano.
- Consecuencia para un protocolo: paga incentivos, atrae liquidez mercenaria, no
  puede demostrar qué TVL trajo ni justificar el próximo budget.
- Consecuencia para el ecosistema: el gasto se concentra en wallets que ya
  tienen Cardano, en lugar de adquirir usuarios nuevos.

## 3. La solución

Tracción es un motor de campañas de incentivos con recompensas vestidas:

1. El protocolo configura la campaña (asset/budget, recompensa, asset a lockear,
   deadline, lock, vesting).
2. El usuario lockea el asset; la campaña crea una **posición** (TVL atribuido)
   y un **vesting lineal** de ContractsLibrary.
3. La recompensa se desbloquea con el tiempo; el usuario reclama lo vestido y
   recupera el principal.
4. El owner cierra y recupera el budget no asignado.
5. El dashboard público muestra TVL, asignado, vestido, reclamado y **costo por
   TVL**.

**Las cuatro capacidades que la auditoría encontró ausentes** quedan cubiertas:
configuración, atribución on-chain, contabilidad verificable y reporting
público.

## 4. Quién paga

| Segmento | Dolor | Disposición a pagar |
|---|---|---|
| Protocolos DEX/lending con incentivos (Minswap, Sundae, Liqwid, Indigo) | No pueden atribuir el TVL que atrajeron ni justificar el gasto | 2% del budget de campaña + SaaS |
| DAOs y protocolos nuevos en launch | Necesitan distribuir recompensas sin mercenary liquidity | 2% + templates |
| Fondos/analistas que evalúan protocolos | No hay datos comparables de incentivos | Suscripción de datos/API (fase 2) |

**Por qué nos eligen:** no tienen que escribir contratos, obtienen vesting +
atribución + dashboard, y pueden mostrar a su comunidad/DAO exactamente qué
compró el gasto. La alternativa es un contrato a medida (semanas de dev) o
nada (seguir a ciegas).

## 5. Modelo de ingresos

1. **Fee de campaña: 2% del budget** (deducido al crear/fondear).
   - Campaña de $50k → $1,000.
   - Campaña de $100k → $2,000.
   - Campaña de $250k → $5,000.
2. **SaaS de analytics:** $99/mes por campaña o $499/mes por protocolo
   (dashboards, export, API, alertas).
3. **Distribution partnerships (fase 2):** fee por adquisición de usuarios fuera
   del ecosistema.

## 6. Unit economics

Supuestos conservadores (año 1):

- 15 protocolos pagan SaaS: 15 × $499 × 12 = **$89,820 ARR**.
- 30 campañas/año, budget promedio $50k, fee 2% = **$30,000**.
- **Ingreso año 1: ~$120k**.
- Costos: infra (Demeter/Blockfrost, hosting) ~$300/mes; soporte/dev ~$2,000/mes;
  **gross margin > 85%**.
- Break-even operativo: ~10–12 protocolos pagos + 15 campañas/año.

Escenario año 2–3:

- 100 protocolos × $499/mes = **$598k ARR**.
- 200 campañas × $100k × 2% = **$400k**.
- **~$1M ARR** con el mismo equipo pequeño; el costo marginal de una campaña es
  casi cero.

## 7. Mercado

- **TAM:** gasto global en incentivos y distribución de tokens (cripto). Merkl y
  Turtle Club existen precisamente porque hay demanda; el gasto en incentivos es
  una línea de presupuesto estándar en DeFi.
- **SAM:** protocolos de Cardano con incentivos activos. El TVL de Cardano DeFi
  ronda los **$67M** (snapshot de la auditoría); si se gasta un 5–10% anual en
  incentivos, son **$3.4–6.7M** de budget → **$68k–134k** de fee potencial, más
  SaaS. Es un mercado inicial chico pero real, y crece con el TVL.
- **SOM año 1:** 10–15 protocolos y 20–30 campañas, con design partners.
- **Expansión:** el motor es chain-agnóstico en su lógica; después de Cardano,
  EVM/Solana y protocolos de incentivos de creadores.

## 8. Competencia y diferenciación

| Competidor | Qué hace | Qué no hace |
|---|---|---|
| Merkl / Turtle Club (EVM) | Distribución de recompensas y campañas | No existen en Cardano; no tienen vesting + atribución on-chain + contabilidad pública como primitiva |
| Galxe / Zealy | Quests y campañas de engagement | No miden capital/TVL atribuido; no tienen vesting on-chain |
| SundaeSwap Yield Farming v2 | Farming de un protocolo | No es un motor multi-campaña con atribución/reporting |
| Sablier / Streamflow | Streaming/vesting | No son campañas ni atribución de TVL |
| ReBond / CineWealth / Libertum | Revenue shares / RBF | No son campañas de incentivos |

**Nuestro wedge:** la única primitiva que combina **configuración de campaña +
vesting + atribución on-chain del TVL + contabilidad verificable + reporting
público**, Cardano-native y compuesta sobre ContractsLibrary.

## 9. Moat

- **Datos de atribución:** cada campaña genera un historial on-chain de TVL,
  recompensas y retención; con el tiempo, el benchmark de “costo por TVL” se
  vuelve un activo.
- **Templates y integrations:** campañas para DEXs, vaults, lending, launches;
  integraciones con los protocolos.
- **Switching costs:** una vez que el protocolo corre sus campañas y reporta a
  su DAO con nuestros dashboards, migrar es costoso.
- **Network effects:** más campañas → más datos → mejores benchmarks → más
  protocolos.

## 10. Go-to-market

1. **Design partners (Q1 2026):** 3–5 protocolos Cardano; una campaña piloto
   gratis a cambio de un case study y feedback.
2. **Case study:** “X protocol atribuyó $Y de TVL a una campaña de $Z, con un
   costo por TVL de $W”.
3. **Distribución:** Discord/X de Cardano, Cardano Foundation/IOG, Demeter,
   oficinas de horas, grants.
4. **Self-serve:** templates y CLI; el protocolo crea su campaña en minutos.
5. **Expansión:** otros chains y verticales (creators, loyalty) después de
   validar Cardano.

## 11. Roadmap

| Fase | Qué | Cuándo |
|---|---|---|
| MVP (hackathon) | Campaña, posiciones, vesting, dashboard, preprod | Dic 2026 |
| Piloto | 3–5 protocolos, case studies, analytics | Q1 2026 |
| v1 | Rewards pro-rata por TVL, CIP-113 certificates, API, alertas | Q2 2026 |
| Mainnet | Auditoría, mainnet, partnerships de distribución | Q3 2026 |
| Multi-chain | EVM/Solana, verticales de creadores | 2027 |

## 12. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| TVL de Cardano chico | Empezar con design partners; costo bajo; expansión multi-chain |
| Adopción de protocolos | Piloto gratis + case study; integrarse a su flujo de reporte |
| Regulación de tokens/incentivos | No custodiamos fondos; el protocolo configura sus términos; disclaimers |
| ContractsLibrary beta | Versiones pinneadas; tests; riesgo documentado |
| Competencia EVM entra a Cardano | Moat de datos/integraciones; ser el primero y el estándar local |

## 13. El ask

- **3–5 protocolos** para pilotos en Q1 2026.
- **Cardano Foundation “$5,000 to ship”**: auditoría + mainnet.
- **Demeter Pro / soporte de Always True** para infra y mainnet.
- **Introducciones** a protocolos con incentivos activos.

## 14. Declaración de rentabilidad

Tracción cobra por campaña (2% del budget) y por analytics ($99–$499/mes). Con
10–15 protocolos y 20–30 campañas al año cubre costos operativos; con 100
protocolos y 200 campañas llega a ~$1M ARR con un equipo pequeño. El producto
resuelve un gap que la propia auditoría del ecosistema marca como el #1 en
incentivos, y lo hace con contratos reutilizados de ContractsLibrary, no con una
primitiva nueva sin validar.

> Prototipo de testnet. No es asesoría financiera ni una promesa de rendimiento.
