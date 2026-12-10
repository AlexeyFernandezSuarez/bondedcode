# Reglas del Cardano DevX Hackathon (resumen operativo)

Fuente oficial: <https://alwaystrue.io/terms-hackathon> y la web actualizada
<https://alwaystrue.io/hackathon> (cambios anunciados el 9 dic 2026).
Ante cualquier duda, las reglas oficiales prevalecen sobre este resumen.

## Formato: proyecto propio, no tareas asignadas

**No es un CTF ni una lista de retos técnicos asignados.** Es un hackathon de
**proyecto**: elegís una idea DeFi, la construís con el toolkit y la defendés.

- **Brief:** “Ship a DeFi dApp or protocol that holds up on mainnet.”
- **“Any DeFi idea qualifies.”** Las categorías son puntos de partida, no una
  lista cerrada: DEX/AMM, lending, stablecoins, token launches/vesting, DAO
  treasuries, multisig wallets, yield/staking, payments/escrow.
- **Fase 1 — Hacking (10–13 dic):** sólo código. Repo, contratos, tests,
  frontend y deploy a preprod.
- **Fase 2 — Business (14–15 dic):** todos preparan un pitch de ~20 min sobre
  viabilidad/rentabilidad. Los shortlisted lo presentan en una llamada grabada;
  el resto sube el pitch como PDF al repo antes del **15 dic 18:00 UTC**.
- **Stack:** `cardano-init` + ContractsLibrary. Recomendado: Aiken on-chain,
  MeshJS off-chain, Yaci DevKit devnet. Opcional: Demeter free “Flexible”.

## Fechas (UTC / hora argentina)

| Hito | UTC | Argentina (UTC-3) |
|---|---|---|
| Apertura + kickoff | 10 dic, 12:00 | 10 dic, 09:00 |
| Kickoff form (obligatorio) | 10 dic, 12:00–23:59 | 10 dic, 09:00–20:59 |
| Cierre de submissions (código) | 13 dic, 18:00 | 13 dic, 15:00 |
| Pre-screening | 14 dic | 14 dic |
| Pitch PDF (no shortlisted) | 15 dic, 18:00 | 15 dic, 15:00 |
| Presentaciones shortlist | 15 dic (llamada grabada) | 15 dic |
| Notificación de ganadores | ≤ 20 dic, 18:00 | ≤ 20 dic, 15:00 |
| Verificación/reclamo de premio | ≤ 28 dic, 12:00 | ≤ 28 dic, 09:00 |

> La página de términos puede tardar en reflejar los cambios; la web y los
> announcements del 9 dic ya muestran las fechas nuevas.

## Elegibilidad

- 18+ años.
- No residentes/ciudadanos de Singapur ni jurisdicciones sancionadas.
- No empleados de IOG / Always True ni familiares directos.
- **No haber ganado antes un premio en un hackathon basado en Cardano.**
- Equipos permitidos: **cada integrante se registra individualmente**.

## Requisitos de la submission

1. Proyecto **nuevo**, empezado dentro del período del hackathon.
2. Repo **público en GitHub**, creado **después del 10 dic 12:00 UTC** y público
   desde su creación.
3. **Primer commit = proyecto generado por `cardano-init`**.
4. Usar **ContractsLibrary** para crear el proyecto (reutilizar/forkear/componer
   contratos; documentar qué es nuevo). `cardano-init v0.6.1` tiene
   `--contracts-library`.
5. Pasar `just build` y `just test`, **incluyendo los tests end-to-end del
   devnet**.
6. Tests propios para **tus validadores**.
7. Validadores **desplegados en preprod**, con **script addresses y policy IDs
   en el README**.
8. Frontend contra preprod con **un solo comando** documentado (ej.
   `just frontend`), **`.env.example`** y aceptar una **provider key externa**
   (Blockfrost o Koios).
9. README con **integrantes del equipo** y overview del proyecto.
10. Al menos un integrante debe dar una **entrevista grabada** con Always True
    durante o después del evento.
11. Formulario final: URL del repo + **SHA del commit final** + frontend
    hosteado (opcional). **Solo ese commit se juzga.**

## Criterios de evaluación

1. **Ejecución técnica** — arquitectura, calidad de código, ingeniería.
2. **Innovación** — novedad y aplicación real.
3. **Completitud** — ¿está terminado?
4. **Seguridad** — ¿el protocolo es seguro?
5. **Herramientas** — ¿usa bien `cardano-init` y ContractsLibrary?

Solo se evalúa **funcionalidad nueva** construida para el hackathon; lo
preexistente/open-source debe estar identificado.

## Premios

- 1°: USD 10.000
- 2°: USD 6.000
- 3°: USD 4.000

El equipo ganador recibe apoyo para llevar el MVP a producto. Pago en ADA o
stablecoin de Cardano, a criterio del sponsor. Verificación de identidad y
wallet hasta el **28 dic 12:00 UTC**.

## Links

- Landing: <https://alwaystrue.io/hackathon>
- Registro: <https://luma.com/nbz5nwo6>
- Reglas: <https://alwaystrue.io/terms-hackathon>
- Discord: canal `#devx-hackaton-2026` del server AlwaysTrue
