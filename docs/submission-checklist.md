# Checklist de submission — Tracción

Marcar todo antes del **13 dic 2026, 18:00 UTC** (15:00 Argentina).

## Antes del kickoff (10 dic, 12:00 UTC)

- [x] Registro en Luma (<https://luma.com/nbz5nwo6>).
- [x] Equipo definido: Alexey Fernández Suárez (solo), contacto
      `alexeyfernandezsuarez@gmail.com`.
- [x] Wallet de testnet preprod creada y fondeada (sin fondos reales).
- [x] Provider preprod listo: Demeter Blockfrost + `DEMETER_API_KEY`.
- [x] Entorno validado: `aiken`, `cardano-init`, `just`, `yaci-devkit`, Docker
      OK en WSL2.

## Minuto 0 del hackathon

- [x] `cardano-init --name bondedcode --contracts-library --devnet yaci`.
- [x] `CARDANO_NETWORK=preprod` en `.env`.
- [x] Primer commit **solo** con el scaffold generado (`31fd804`).
- [x] Repo público `https://github.com/AlexeyFernandezSuarez/bondedcode`
      creado después de las 12:00 UTC y pusheado.
- [x] Kickoff form enviado (10 dic, ~13:00 UTC): team `Alexey Fernández Suárez`,
      repo `https://github.com/AlexeyFernandezSuarez/bondedcode`,
      contacto `alexeyfernandezsuarez@gmail.com`. Confirmación de Google Forms
      recibida.
- [x] El organizador confirmó que se mantiene el repo `bondedcode` con el
      proyecto nuevo adentro.

## Implementación

- [x] Producto definido: **Tracción**, motor de campañas de incentivos con
      recompensas vestidas (categoría “Vested reward campaigns”).
- [x] Gap documentado: AlphaGrowth §2.3, E1 28.8/100, cero motores en Cardano.
- [x] Spec: `specs/features/002-vested-campaigns/spec.md`.
- [x] Validador `on-chain/validators/campaign.ak` + `test_token.ak`.
- [x] 47 tests propios (41 campaña + 6 recibo) (happy + negativos + invariantes).
- [x] `aiken check`: 54 checks, 0 errores, 0 warnings.
- [x] Off-chain `campaign.ts` + `campaign-cli.ts`; typecheck/build verdes.
- [x] ContractsLibrary reutilizado y documentado (`linear_vesting`, `Settings`,
      `authorization`); nuevo: la capa de campaña.
- [x] Sin secretos versionados (`wallet/`, `.env.local`, `.env.demeter` fuera de
      Git).
- [ ] `docs/dx-log.md` actualizado con las fricciones del proyecto nuevo.

## Preprod

- [x] Settings de ContractsLibrary desplegado en preprod:
      tx `958ac6d312145f003f6cbb0048f93c2e833f92b84b00c05bd1fbc9e08f336609`
      (`pause_protocol = false`).
- [x] Token de recompensa (TIDE) y lock (LOCK) minteados en preprod.
- [x] Campaña CAMP3 creada en preprod.
- [x] Enroll, claim, unlock y close ejecutados en preprod (CAMP3).
- [x] Script address, policy IDs y tx hashes copiados al README.
- [x] Frontend compila y está cableado; demo server-side probado contra preprod
      (enroll, claim, unlock reales).
- [x] Campaña abierta para jueces: `DEMO12` hasta el 15 dic 19:45 UTC; `DEMO14`/`DEMO13`
      queda 100% vestida para probar Claim/Unlock.

## Antes de entregar

- [x] README: equipo, overview, arquitectura, cómo correr, deploy, demo.
- [x] `.env.example` completo (sin valores reales) en `frontend/` y `off-chain/`.
- [x] Un solo comando para el frontend (`just frontend`).
- [ ] Video demo de 3 min grabado (shot list en `docs/pitch/VIDEO-SHOT-LIST-EN.md`).
- [ ] Entrevista con Always True agendada/grabada.
- [x] `just build` + `just test` desde un clon limpio del repo remoto (WSL):
      build OK y "All tests passed" (54 checks, 9 off-chain, devnet 10/10).
- [x] Commit final inmutable + tag `submission` (se mueve en cada push final).
- [ ] **Hosted demo desplegado** (`Dockerfile` + `render.yaml`, ver
      `docs/DEPLOY.md`) y URL agregada al README.
- [ ] Commit final + tag `submission` pusheados **antes del 13/12 18:00 UTC**.
      A esa hora los organizadores **forkean el repo**: no se aceptan cambios
      después. Runbook: `docs/SUBMIT.md`.
- [ ] Formulario final enviado con repo URL + SHA + frontend URL (opcional).
- [x] Pitch deck PDF (13 slides) + guion de 20 min en `docs/pitch/` (incluido en el commit final).
- [x] Verificar que el repo no tenga archivos del proyecto anterior (solo el
      nombre del repo y la nota histórica).

## Business Phase (14–15 dic)

- [ ] Pitch de ~20 min: problema, demo, arquitectura, seguridad, modelo de
      negocio/rentabilidad.
- [ ] Pitch PDF obligatorio en el repo antes del **14 dic, fin del día UTC**
      (ya está en el commit final).
- [ ] Si quedamos shortlisted: presentar en la llamada grabada del 15 dic.

## Evidencia para la entrevista

- [ ] `docs/dx-log.md` con las fricciones concretas (Aiken/MeshJS/Settings/
      Yaci/Windows).
- [ ] `docs/security/threat-model.md` y tests.
- [ ] Tx hashes de preprod en el README.
