# 05 — Guion de demo (3 minutos)

## Antes de grabar

- [ ] Wallet con tADA en preprod y red correcta (preprod, networkId 0).
- [ ] `settings.json` con `pause_protocol = false`.
- [ ] Campaña creada y con al menos un participante; idealmente dos, para que el
      dashboard no esté vacío.
- [ ] Tiempos relativos al chain time: `end` y `lock_until` en el futuro cercano;
      `vest_start`/`vest_end` con al menos un tramo ya vestido para poder
      reclamar en vivo. Si no, usar una campaña ya avanzada.
- [ ] Frontend corriendo (`just frontend`) y wallet conectada.
- [ ] Pestañas listas: dashboard, explorador de preprod (Cardanoscan) con las tx.
- [ ] Plan B: si preprod falla, mostrar los tx hashes y el estado en el
      explorador; o correr el flujo en el devnet local.

## Guion

### 0:00–0:20 — Problema
"Cardano tiene protocolos que gastan tokens en incentivos, pero no pueden
atribuir el TVL que ese gasto trajo ni reportarlo. La auditoría AlphaGrowth
puntúa esta categoría 28.8/100 y dice que hay cero motores de campaña en
Cardano. Tracción es ese motor."

### 0:20–0:40 — Qué es
"Un protocolo configura una campaña: presupuesto, recompensa por participante,
asset a lockear, deadline, lock y vesting. El usuario lockea, recibe una
recompensa que se desbloquea con el tiempo, y el dashboard muestra TVL,
asignado, vestido y reclamado."

### 0:40–1:10 — Crear campaña (owner)
- Mostrar el formulario/CLI de creación.
- Parámetros: reward `TIDE`, budget 10,000, 100 por participante, lock 5 ADA,
  lock 30 min, vest 31→90 min, end 30 min.
- Mostrar la tx en el explorador y el campaign address.
- Señalar el NFT de campaña: "esta es la identidad on-chain que permite
  atribuir posiciones y vestings a esta campaña".

### 1:10–1:40 — Enrolar (participante)
- Conectar wallet del participante.
- Enroll: lockear 5 ADA.
- Mostrar la tx: campaña actualizada (`allocated += 100`, `participants += 1`),
  posición con 5 ADA, vesting UTxO con 100 TIDE.
- "El TVL atribuido a la campaña ahora es 5 ADA; la recompensa está vestiendo."

### 1:40–2:10 — Dashboard
- Refrescar: TVL 5 ADA, asignado 100 TIDE, vestido X, reclamado 0, costo por
  TVL.
- "Todo se lee de la cadena: no hay una base de datos privada que haya que
  creer."

### 2:10–2:30 — Reclamar
- Claim de lo vestido.
- Mostrar el balance del participante y el vesting restante.
- "El participante solo puede reclamar lo que ya se vistió; no puede dumpear la
  recompensa completa."

### 2:30–2:50 — Desbloquear y cerrar
- Unlock del principal después de `lock_until`.
- Close de la campaña por el owner después de `end`: recupera el budget no
  asignado y el NFT.
- "El protocolo recupera lo que no usó; no queda dinero atrapado."

### 2:50–3:10 — Pausa y seguridad
- `settings-init`/`pause` (o mostrar el estado ya pausado).
- Intentar enroll: falla por `pause_protocol`.
- Mostrar que claim/unlock siguen funcionando.
- "La pausa frena nuevos enrollments, pero nunca encierra a los usuarios."

### 3:10–3:30 — Cierre
- "15 tests propios, 22 checks de Aiken, e2e en devnet, preprod con tx públicas.
  ContractsLibrary reutilizado: vesting y Settings. El negocio: 2% del budget +
  SaaS de analytics. El gap: la auditoría pide este motor y no existe en
  Cardano."

## Qué mostrar en pantalla (orden)

1. Dashboard con la campaña y las métricas.
2. Explorador con la tx de creación (NFT + budget).
3. Explorador con la tx de enroll (posición + vesting).
4. Claim y balance.
5. Unlock y close.
6. Pausa + intento de enroll fallido.
7. Slide de arquitectura/seguridad/tests.

## Frases clave

- "No es un farm más: es el motor de campañas que Cardano no tiene."
- "Cada campaña tiene un NFT que permite atribuir el TVL on-chain."
- "La recompensa viste; el principal se recupera."
- "El protocolo recupera el budget no usado."
- "La pausa bloquea enrollments, no encierra usuarios."
- "2% del budget + analytics; el gasto se vuelve medible."
