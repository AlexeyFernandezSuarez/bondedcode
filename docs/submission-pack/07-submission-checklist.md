# 07 — Submission checklist

Fecha límite: **13 dic 2026, 18:00 UTC** (15:00 Argentina).

## Código

- [x] Repo público `https://github.com/AlexeyFernandezSuarez/bondedcode`.
- [x] Primer commit `31fd804` generado por `cardano-init`.
- [x] `CARDANO_NETWORK=preprod` en `.env`.
- [x] Validador `campaign.ak` + `test_token.ak`.
- [x] 42 tests propios (36 campaña + 6 recibo); `aiken check` 49 checks, 0 errores, 0 warnings.
- [x] Off-chain `campaign.ts` + `campaign-cli.ts`; typecheck/build verdes.
- [x] ContractsLibrary reutilizado (`linear_vesting`, `Settings`,
      `authorization`) y documentado.
- [x] Scaffold gift card conservado para el e2e del devnet.
- [ ] `just build` + `just test` desde un clon limpio del repo remoto.
- [ ] Sin secretos versionados.

## Preprod

- [x] Settings desplegado:
      `958ac6d312145f003f6cbb0048f93c2e833f92b84b00c05bd1fbc9e08f336609`.
- [x] Token de recompensa (TIDE) y lock (LOCK) minteados.
- [x] Campaña creada (CAMP3 lifecycle + DEMO11/DEMO9/DEMO8).
- [x] Enroll, claim, unlock y close ejecutados (CAMP3).
- [x] Address, policy IDs y tx hashes en el README.

## Frontend

- [x] Frontend compila y está cableado al dashboard; smoke test con wallet pendiente.
- [x] Dashboard: TVL, asignado, vestido, reclamado, costo por TVL.
- [x] Acciones: enroll, claim, unlock, close (owner).
- [x] `.env.example` completo (sin valores reales).

## README y docs

- [x] README con overview, arquitectura, equipo y comandos.
- [x] `docs/security/threat-model.md` nuevo.
- [x] `docs/submission-pack/` nuevo (ES/EN).
- [x] README con la tabla de preprod completa.
- [ ] `docs/dx-log.md` actualizado.
- [x] Pack PDF/DOCX/ZIP generado en `docs/submission-pack/dist/`.

## Entrega

- [ ] Commit final inmutable + tag `submission`.
- [ ] Formulario final: repo URL + SHA + frontend URL (opcional).
- [ ] Pitch PDF en el commit final (o listo para el 15 dic 18:00 UTC).
- [ ] Entrevista grabada con Always True agendada/grabada.

## Business Phase

- [ ] Pitch de ~20 min: problema, demo, arquitectura, seguridad, rentabilidad.
- [ ] Si no shortlisted: PDF en el repo antes del 15 dic 18:00 UTC.
- [ ] Si shortlisted: presentación en la llamada grabada del 15 dic.

## Verificación anti-rastros del proyecto viejo

- [ ] No quedan archivos del proyecto anterior (solo el nombre del repo y la
      nota histórica).
- [ ] `git log --oneline` no muestra commits del proyecto viejo.
- [ ] `git ls-files` no incluye archivos del proyecto anterior.
- [ ] El repo remoto no muestra archivos del proyecto anterior en `main`.
- [ ] `docs/submission-pack/dist/` no contiene archivos del pack anterior.

---

## English

Deadline: **13 Dec 2026, 18:00 UTC**.

- [x] Public repo, first commit `cardano-init`.
- [x] Campaign validator + 42 tests; `aiken check` 49/0/0.
- [x] Off-chain campaign bindings + CLI.
- [x] ContractsLibrary reused and documented.
- [x] Settings deployed on preprod.
- [ ] Campaign flow on preprod (mint, create, enroll, claim, unlock, close).
- [ ] README preprod table complete.
- [ ] Frontend against preprod with an external provider key.
- [ ] Final commit + tag + final form.
- [ ] Pitch PDF in the final commit or by 15 Dec 18:00 UTC.
- [ ] Recorded interview.
- [ ] No traces of the old project in the repo or history.
