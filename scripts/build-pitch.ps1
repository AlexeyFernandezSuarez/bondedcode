# Regenera el pitch PDF a partir del HTML (Chrome headless).
# Uso: powershell -ExecutionPolicy Bypass -File scripts/build-pitch.ps1
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
if (-not (Test-Path $chrome)) { throw "Chrome no encontrado en $chrome" }

$pairs = @(
  @{ Html = "docs\pitch\pitch-en.html"; Pdf = "docs\pitch\Traccion-Pitch-EN.pdf" }
)

foreach ($pair in $pairs) {
  $html = Join-Path $root $pair.Html
  $pdf = Join-Path $root $pair.Pdf
  if (-not (Test-Path $html)) { throw "Falta $html" }
  $url = "file:///" + ($html -replace "\\", "/")
  & $chrome --headless=new --disable-gpu --no-pdf-header-footer `
    "--print-to-pdf=$pdf" $url | Out-Null
  if (-not (Test-Path $pdf)) { throw "No se generó $pdf" }
  Write-Host "PDF: $pdf"
}

# La captura del dashboard se regenera aparte, con el demo server corriendo:
#   chrome --headless=new --window-size=1440,1560 --screenshot=docs/pitch/assets/dashboard.png "http://localhost:4173/?demo=1&lang=en"
