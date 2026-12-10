# Threat model — <PROYECTO>

> Completar antes de escribir validadores. Actualizar cuando cambie el diseño.
> Este documento es lo primero que lee un auditor (y un juez).

## 1. Resumen

- **Qué hace el protocolo** (2–3 frases):
- **Red objetivo**: preprod (demo) / mainnet (producción)
- **Contratos** (validators y policies, con ruta):
- **Contratos de ContractsLibrary reutilizados**:

## 2. Activos en riesgo

| Activo | Dónde vive | Quién puede moverlo | Impacto si se pierde |
|---|---|---|---|
| ADA | | | |
| Token de protocolo | | | |
| NFT de estado | | | |
| LP / receipt tokens | | | |

## 3. Actores y confianza

| Actor | Puede | No puede | Clave/credencial |
|---|---|---|---|
| Usuario | | | |
| Beneficiario / LP | | | |
| Admin / arbiter | | | |
| Keeper / relayer | | | |
| Atacante | arbitrario | | |

**Supuestos de confianza** (ser explícito):
- El admin puede / no puede upgradear...
- Si el admin desaparece, los fondos...
- El oráculo es confiable / está fuera de alcance...
- El provider (Blockfrost/Koios) puede censurar, pero no robar...

## 4. Invariantes

| # | Invariante | Test que lo cubre | Estado |
|---|---|---|---|
| 1 | Conservación de valor | | |
| 2 | Unicidad de estado (NFT) | | |
| 3 | Continuidad de datum | | |
| 4 | Autorización por rama | | |
| 5 | No reutilización de output | | |
| 6 | Suministro de tokens | | |
| 7 | Deadlines | | |
| 8 | Progreso / recovery | | |
| 9 | Cota de recursos | | |
| 10 | Monotonicidad | | |

## 5. Superficie de ataque

- [ ] Spending validators
- [ ] Minting/burning policies
- [ ] Stake validators (withdraw/publish)
- [ ] Off-chain builders (¿pueden construir un tx válido pero inseguro?)
- [ ] Frontend (¿confía en datos del usuario?)
- [ ] Deploy (hashes, parámetros, referencias)
- [ ] Governance / upgrade path

## 6. Fuera de alcance

- ...

## 7. Decisiones de diseño con impacto en seguridad

| Decisión | Alternativa descartada | Por qué |
|---|---|---|
| | | |
