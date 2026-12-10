# Tracción — Submission Pack

Documentación lista para adjuntar o enviar a la organización, jueces, mentores o
posibles pilotos.

> **Estado:** documento vivo, actualizado el **10 dic 2026**. El producto es
> **Tracción**; el repositorio se llama `bondedcode` por indicación del
> organizador. Los valores de preprod marcados como _pendientes_ se completan
> con la corrida final y se commitean antes del **13 dic 18:00 UTC**.

## Archivos

| Archivo | Para qué | Cuándo se usa |
|---|---|---|
| `01-team-and-registration.md` | Equipo, inscripción, elegibilidad y contacto | Kickoff / consultas |
| `02-project-one-pager-ES.md` / `-EN.md` | Resumen ejecutivo de Tracción | Adjuntar en emails / jueces |
| `03-architecture-and-security-ES.md` / `-EN.md` | Arquitectura, contratos, invariantes, tests | Revisión técnica / entrevista |
| `04-business-pitch-ES.md` / `-EN.md` | Pitch de negocio y rentabilidad | Business Phase (14–15 dic) |
| `05-demo-script-ES.md` / `-EN.md` | Guion de demo de 3 minutos | 13–15 dic |
| `06-dx-interview-notes.md` | Fricciones y feedback de herramientas | Entrevista con Always True |
| `07-submission-checklist.md` | Checklist de submission y links | 10–13 dic |
| `08-email-templates.md` | Plantillas de email (ES/EN) | Durante el evento |

## Attach-ready (`dist/`)

El script `scripts/build-submission-pack.ps1` genera, a partir de los Markdown:

| Archivo | Formato | Uso |
|---|---|---|
| `Traccion-Summary-ES.pdf` / `-EN.pdf` | PDF 1 página | Adjuntar en email/chat |
| `Traccion-Pack-ES.pdf` / `-EN.pdf` | PDF multi-página | Enviar a jueces/mentores |
| `*.docx` | Word | Versión editable |
| `Traccion-Submission-Pack-ES-EN.zip` | ZIP | Todo junto |

El **pitch deck** (13 slides, 16:9, inglés) vive aparte: `docs/pitch/Traccion-Pitch-EN.pdf`,
con guion de presentación en `docs/pitch/SPEAKER-NOTES-EN.md`.

Los PDF/DOCX se regeneran después de la corrida final de preprod, cuando estén
completos los addresses, policy IDs y tx hashes.

## Reglas de oro

- **No incluir** seeds, mnemonics, API keys, `.env.local`, `.env.demeter` ni
  `wallet/`.
- La **wallet address de preprod es pública**; se puede compartir.
- Tracción es un **prototipo de testnet**; no es un producto regulado, no es
  asesoría financiera y no promete rendimientos.
- El repo oficial se creó después de las 12:00 UTC del 10 dic; el primer commit
  es el scaffold de `cardano-init` (`31fd804`).
- El nombre del repo (`bondedcode`) es histórico y está aprobado por el
  organizador; el producto es Tracción.

## Enlaces

- Repo: <https://github.com/AlexeyFernandezSuarez/bondedcode>
- Evento: <https://alwaystrue.io/hackathon>
- Reglas: <https://alwaystrue.io/terms-hackathon>
- Deck del kickoff: <https://alwaystrue.io/hackathon/kickoff>
- Auditoría AlphaGrowth (gap §2.3):
  <https://ipfs.io/ipfs/bafybeibw2hkvqy7bjb3j2rvirhexgf42prquwm4ci4qpcjk2zox7n3axpa>
