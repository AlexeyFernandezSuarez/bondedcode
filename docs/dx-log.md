# DX log — Developer Experience

Este log alimenta la entrevista con Always True y es parte de lo que el
hackathon evalúa. Anotar en el momento, no al final.

Formato sugerido:

```
## 2026-12-10 14:32 UTC — <herramienta>
- Quería: ...
- Probé: ...
- Resultado: ...
- Error literal: ...
- Cómo lo resolví: ...
- Qué mejoraría: ...
```

## Setup previo

### 2026-12-08 — Instalación del toolchain (Windows + WSL2)
- Quería: correr `just test` del scaffold (Aiken + MeshJS + Yaci).
- Probé: `cardano-init` en Windows; `yaci-devkit` npm falla con
  `Unsupported platform: win32`.
- Resultado: el stack completo funciona en WSL2 Ubuntu-26.04 con Docker Desktop.
- Qué mejoraría: documentar explícitamente que en Windows hay que usar WSL para
  el devnet; el instalador de `cardano-init` falla en Git Bash por el `tar` de
  MSYS.

## Durante el hackathon — Tracción

### 2026-12-10 — Aiken: imports y sum types
- Quería: un validador `campaign` con dos variantes de datum (campaña/posición).
- Probé: `use` al final del archivo para los tests; `expect state: CampaignState
  = raw`.
- Resultado: Aiken exige todos los `use` arriba; el upcast de un sum type a
  `Data` necesita `let data: Data = state` (no lo infiere en el return).
- Qué mejoraría: el error de `use` es claro; el de upcast no tanto.

### 2026-12-10 — Aiken: `expect 1 = list.count(...)`
- Quería: exigir exactamente una posición y un vesting por enrollment.
- Probé: `expect 1 = list.count(outputs, predicate)`.
- Resultado: funciona y falla con un trace legible.
- Qué mejoraría: nada; es una buena primitiva.

### 2026-12-10 — MeshJS: `lockParts` se compone con parts propias
- Quería: crear el UTxO de vesting de ContractsLibrary dentro de la tx de
  enrollment.
- Probé: `...lockParts({ datum, networkId })` concatenado con `spend.plutus` y
  `output`.
- Resultado: funciona; el builder balancea el ADA y el reward.
- Qué mejoraría: documentar que `lockParts` solo devuelve el output (no el
  `spend`), y que el caller debe aportar el input del reward.

### 2026-12-10 — MeshJS: tipos de `builtinByteString`/`integer`
- Quería: armar `mConStr0([...])` con bytes e ints.
- Probé: pasar `builtinByteString(x)`/`integer(n)` directo.
- Resultado: TS no los acepta como `Data` (aunque en runtime lo son); hay que
  castear (`as unknown as Data`) o usar helpers.
- Qué mejoraría: que `mConStr*` acepte `BuiltinByteString | Integer` en los
  tipos.

### 2026-12-10 — ContractsLibrary: hash del vesting
- Quería: parameterizar el validador de campaña con el script hash de
  `linear_vesting`.
- Probé: `resolveScriptHash(vestingScript().code, vestingScript().version)`.
- Resultado: coincide con `validatorHash` del blueprint
  (`22de5b9b...`); el paquete no exporta `validatorHash` públicamente.
- Qué mejoraría: exportar `validatorHash` desde `@contracts-library/meshjs`.

### 2026-12-10 — Settings en preprod
- Quería: desplegar la instancia de Settings que lee la campaña.
- Probé: `npx tsx src/cli.ts settings-init 0` con `INDEXER_URL` vacío.
- Resultado: tx `958ac6d312145f003f6cbb0048f93c2e833f92b84b00c05bd1fbc9e08f336609`;
  `settings.json` guardado.
- Qué mejoraría: el comando no imprime el address del Settings; conviene
  agregarlo.

### 2026-12-10 — Windows/Git Bash: `npm run build` no encuentra `tsc`
- Quería: build del off-chain en Windows.
- Probé: `npm run build`, `npx --no-install tsx`.
- Resultado: `tsc`/`tsx` no están en el PATH del shell MSYS; en WSL
  (`npm run build`, `npx tsx`) funciona.
- Qué mejoraría: documentar “usar WSL para build/test” o publicar un
  `npm exec` que resuelva el bin local.

### 2026-12-10 — Discord: transcripción del kickoff
- Quería: la transcripción/grabación del welcome de roberm.
- Probé: todos los canales de texto, pins, threads y búsqueda.
- Resultado: no publicada todavía; el anuncio dice que la subirán a
  `#announcements`. La fuente escrita es el deck de 19 slides
  (`alwaystrue.io/hackathon/kickoff`).
- Qué mejoraría: publicar la grabación/transcripción junto con el deck y
  pinearla en `#announcements`. 

## Hallazgos del setup (8 dic 2026)

### `yaci-devkit` no soporta Windows nativo
- Error: `Unsupported platform: win32`.
- Solución: WSL2 Ubuntu-26.04 + Docker Desktop; todo el pipeline corre ahí.
- Mejora: el instalador de `cardano-init` en Windows falla desde Git Bash
  (`tar` de MSYS interpreta `C:` como host remoto). Se resuelve bajando el
  `.tar.gz` y extrayendo con `C:\Windows\System32\tar.exe`.

### `npm` 9 de Ubuntu rompe `rollup` en un clon limpio
- Error: `Cannot find module @rollup/rollup-linux-x64-gnu` al correr
  `just test` después de `npm install`.
- Causa: bug de dependencias opcionales de npm 9 (Ubuntu 26.04 empaqueta
  9.2.0).
- Fix: `npm install -g npm@11` (11.21.3). Pipeline completo en verde.
- Mejora: `cardano-init doctor` podría advertir la versión mínima de npm.

### `vodka` / `mocktail` incompatible con stdlib v4
- Error: `mocktail/virgin_outputs.ak` importa `cardano/assets.{Value}`, que en
  stdlib v4 pasó a `Assets`.
- No hay release nuevo (último 0.1.23, feb 2026).
- Solución: fixtures propias (`prep/templates/on-chain/lib/fixtures/mock.ak`),
  validadas con Aiken 1.1.24. Property tests con `aiken-lang/fuzz` v3.0.0.
- Mejora: la doc de testing asume `mocktail`; convendría marcar la versión de
  stdlib compatible.

### Demeter Blockfrost requiere header en una de las URLs
- La URL "key-in-host" (`..._URL_2`) funciona con `BlockfrostProvider`.
- La URL genérica devuelve 401 si no se manda `dmtr-api-key`; Mesh no permite
  headers en `BlockfrostProvider`.
- Solución: usar `URL_2`; `U5CProvider` sí acepta headers para UTxO RPC.

### MeshJS en Vite necesita polyfills
- Error: `pbkdf2Sync is not exported by __vite-browser-external` (core-cst).
- Solución: `vite-plugin-node-polyfills` (globals Buffer/global/process,
  protocolImports). Build del frontend en verde.
- Mejora: la guía oficial de Mesh recomienda `rollup-plugin-polyfill-node`,
  cuyos subpaths no existen en la versión actual; conviene actualizarla.

### `cardano-cli` en la imagen oficial
- El entrypoint de `ghcr.io/intersectmbo/cardano-node` no es `cardano-cli`.
- Solución: `docker run --entrypoint cardano-cli ...`.
- Versión validada: 11.2.3.0.

### `cardano-init` 0.6.1 + `--contracts-library`
- Released el 9 dic 2026; agrega `--contracts-library` (fuerza Aiken + MeshJS y
  scaffoldea un gift card pausable con el protocolo Settings; el proyecto lo reutiliza para Settings/e2e y agrega el motor de campañas).
- Actualizado en WSL; rehearsal completo: Aiken 7 tests, MeshJS 10 tests y Yaci
  e2e en verde. La integración con Settings tarda ~6 min.
- `scripts/start-hackathon.sh` ahora usa `--contracts-library`.

### Faucet de preprod: “Dirección” y estado del formulario
- El campo **“Dirección (obligatoria)”** es la **dirección pública de la wallet**
  (`addr_test1...`), no una dirección física. No es evidente para alguien nuevo.
- Al cambiar la red por JavaScript, el formulario de React quedó con estado
  inconsistente y el submit no generaba ninguna request (limpiaba el campo).
- Solución: recargar, elegir **Preprod** desde el `<select>` real, escribir la
  address con eventos de teclado y resolver el reCAPTCHA. Ahí sí envió.
- Resultado: 10.000 tADA, tx
  `e57cd1d7b8132be92125e7d4a48edd26942761aa9b352cec830ed4f6a8356b5e`.
- Mejora: el formulario debería decir “dirección de wallet (addr_test1...)” y
  no resetear el estado al cambiar de red.
