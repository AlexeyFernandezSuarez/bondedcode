# Tracción — pitch

| Archivo | Qué es |
|---|---|
| `Traccion-Pitch-EN.pdf` | Deck de 13 slides, 16:9, en inglés (el que se sube al repo y se presenta). |
| `pitch-en.html` | Fuente del deck (HTML + CSS, sin dependencias). |
| `SPEAKER-NOTES-EN.md` | Guion de 20 minutos, demo paso a paso y respuestas de Q&A. |
| `VIDEO-SHOT-LIST-EN.md` | Shot list de 3 minutos para grabar la pantalla: qué cliquear, qué decir (inglés) y plan B. |
| `assets/dashboard.png` | Captura del dashboard en preprod (slide 5). |

## Regenerar el PDF

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-pitch.ps1
```

Requiere Google Chrome. El PDF usa `@page { size: 297mm 167mm }` (16:9) y se
imprime con `--print-to-pdf`.

## Regenerar la captura

Con el demo server corriendo (`just demo`):

```bash
"C:\Program Files\Google\Chrome\Application\chrome.exe" \
  --headless=new --disable-gpu --window-size=1440,1560 \
  --screenshot=docs/pitch/assets/dashboard.png \
  "http://localhost:4173/?demo=1&lang=en"
```

`?demo=1` abre el dashboard en modo demo y `?lang=en` fija el idioma; los dos
parámetros también sirven para links compartidos.

## Reglas

- Nada de métricas inventadas: los números del deck salen del repo, de preprod
  o de la auditoría de AlphaGrowth (citada).
- El pricing es **ilustrativo** y así se dice en el slide 8.
- Si cambiás un número en el deck, cambialo también en el README.
