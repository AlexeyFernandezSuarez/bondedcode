# 06 — DX interview notes

Notas para la entrevista grabada con Always True. El detalle completo está en
[`../../docs/dx-log.md`](../../docs/dx-log.md).

## Qué funcionó bien

- **`cardano-init 0.6.1 --contracts-library`**: un comando deja el monorepo
  (Aiken + MeshJS + Yaci) compilando y con tests verdes. El scaffold del gift
  card es un ejemplo útil de one-shot NFT + Settings.
- **ContractsLibrary `linear_vesting`**: reutilizar el validador compilado y sus
  builders (`lockParts`/`claimParts`) ahorró días. La composición funcionó: el
  UTxO de vesting se crea dentro de la tx de enrollment sin tocar la librería.
- **`Settings`**: el patrón de reference input + `pause_protocol` es claro y se
  integra bien con un validador propio.
- **Aiken**: los `expect` con traces legibles y `aiken check` con tests unitarios
  hacen el loop muy rápido. `aiken fmt` y el blueprint CIP-57 funcionan.
- **MeshJS 2.x part builder**: `spend.plutus`, `mint.plutus`, `output`,
  `referenceInput`, `validity` y `builder.build(parts, { payer })` es expresivo;
  `lockParts` se concatena sin fricción.
- **Yaci DevKit**: el e2e del scaffold corre en WSL2 + Docker.

## Qué dolió

- **Windows nativo**: `yaci-devkit` falla con `Unsupported platform: win32`; hay
  que usar WSL2. En Git Bash, `npm run build` no encuentra `tsc`/`tsx` (PATH de
  MSYS); en WSL funciona. `cardano-init` desde Git Bash falla por el `tar` de
  MSYS (se resuelve con `C:\Windows\System32\tar.exe`).
- **Sin transcripción del kickoff**: el stage terminó y la grabación/transcripción
  no estaba publicada; la fuente escrita fue el deck de 19 slides. Muchos
  participantes la pidieron. Publicarla y pinearla en `#announcements` junto al
  deck ahorraría preguntas.
- **Settings**: `settings-init` no imprime el address del Settings; para
  integrarlo hay que leer `settings.json`. El comando tampoco imprime el
  `policyId` del NFT de Settings.
- **ContractsLibrary**: `@contracts-library/meshjs` no exporta `validatorHash`
  del vesting; hay que calcularlo con `resolveScriptHash(vestingScript().code,
  version)`. El paquete es pre-release y no auditado; conviene documentar el
  versionado Aiken/npm juntos.
- **Tipos de MeshJS**: `builtinByteString`/`integer` no son asignables a `Data`
  en TypeScript aunque en runtime lo sean; hay que castear. `mConStr2` existe en
  `@meshsdk/common` y se re-exporta, pero no está documentado en el ejemplo.
- **`mocktail`/`vodka`**: incompatibles con stdlib v4 (`Value` → `Assets`); se
  usaron fixtures propias y `aiken-lang/fuzz`.
- **Demeter**: la URL genérica requiere `dmtr-api-key`; `BlockfrostProvider` no
  acepta headers, hay que usar la URL con la key en el host. `U5CProvider` sí
  acepta headers.
- **MeshJS + Vite**: hace falta `vite-plugin-node-polyfills` (Buffer/global/
  process); la guía oficial menciona un plugin con subpaths que no existen.
- **Faucet de preprod**: el campo “Dirección” es la dirección de wallet
  (`addr_test1...`), no una dirección física; el formulario resetea estado al
  cambiar de red. Mejoraría el copy y la validación.
- **Discord**: el formulario de kickoff se publicó tarde y en varios canales; un
  pin con “kickoff form + deck + deadlines” habría evitado confusión.

## Sugerencias concretas

1. Un `cardano-init doctor` que advierta: WSL requerido en Windows, versión de
   npm, `yaci-devkit` no soporta win32, y `tsc`/`tsx` en PATH.
2. Exportar `validatorHash` (y `compiledCode`) desde `@contracts-library/meshjs`.
3. `settings-init` debería imprimir `address`, `policyId` y `tokenName`.
4. Un ejemplo oficial de “validador propio + reference input de Settings” con
   Aiken + MeshJS (el gift card es un buen punto de partida, pero no muestra un
   validador custom que lea Settings).
5. Tipos de `mConStr*` que acepten `BuiltinByteString | Integer`.
6. Publicar la grabación/transcripción del kickoff y pinear el deck + deadlines.
7. Documentar el flujo de provider para frontend (Blockfrost/Demeter/Koios) con
   un `.env.example` único y un comando `just frontend`.

## Frases/errores para citar

- `Unsupported platform: win32` (yaci-devkit en Windows).
- `"tsc" no se reconoce como un comando interno o externo` (Git Bash).
- `pbkdf2Sync is not exported by __vite-browser-external` (Mesh + Vite).
- `mocktail/virgin_outputs.ak` importa `cardano/assets.{Value}` (stdlib v4
  cambió a `Assets`).
- `Settings UTxO not found at ...` (falta `settings-init` o reference input).
- `Not a position datum` / `Not a campaign datum` (decoder propio; útil para
  debug).
