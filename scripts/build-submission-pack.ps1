# Genera el pack de submission de Tracción (ES/EN) en docs/submission-pack/dist.
# Requiere: pandoc 3.x y Google Chrome (headless). PowerShell 5+.
$ErrorActionPreference = "Stop"

$root = "D:\work\projects\devx-hackaton-2026\docs\submission-pack"
$dist = Join-Path $root "dist"
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$profile = Join-Path $env:TEMP "chrome-pdf-profile-traccion"

New-Item -ItemType Directory -Force -Path $dist | Out-Null

$cssSummary = @'
@page { size: A4; margin: 18mm 16mm; }
html { font-size: 11pt; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #111; line-height: 1.45; }
h1 { font-size: 24pt; margin: 0 0 6pt; letter-spacing: -0.4pt; }
h2 { font-size: 13pt; margin: 14pt 0 4pt; border-bottom: 1px solid #ddd; padding-bottom: 2pt; }
h3 { font-size: 11.5pt; margin: 10pt 0 3pt; }
p, li { font-size: 10.5pt; }
table { width: 100%; border-collapse: collapse; margin: 6pt 0; font-size: 9.5pt; }
th, td { border: 1px solid #ccc; padding: 3pt 4pt; text-align: left; vertical-align: top; }
th { background: #f3f3f3; }
blockquote { border-left: 3px solid #999; margin: 8pt 0; padding: 2pt 8pt; color: #444; background: #fafafa; }
code { font-family: "Cascadia Mono", Consolas, monospace; font-size: 9pt; background: #f4f4f4; padding: 0 2pt; }
a { color: #0b57d0; text-decoration: none; }
'@

$cssFull = @'
@page { size: A4; margin: 18mm 16mm; }
html { font-size: 11pt; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #111; line-height: 1.45; }
h1 { font-size: 22pt; margin: 0 0 8pt; letter-spacing: -0.3pt; page-break-before: always; }
h1:first-of-type { page-break-before: avoid; }
h2 { font-size: 14pt; margin: 16pt 0 5pt; border-bottom: 1px solid #ddd; padding-bottom: 2pt; }
h3 { font-size: 12pt; margin: 12pt 0 4pt; }
p, li { font-size: 10.5pt; }
table { width: 100%; border-collapse: collapse; margin: 8pt 0; font-size: 9.5pt; page-break-inside: avoid; }
th, td { border: 1px solid #ccc; padding: 3pt 4pt; text-align: left; vertical-align: top; }
th { background: #f3f3f3; }
blockquote { border-left: 3px solid #999; margin: 8pt 0; padding: 2pt 8pt; color: #444; background: #fafafa; }
code { font-family: "Cascadia Mono", Consolas, monospace; font-size: 9pt; background: #f4f4f4; padding: 0 2pt; }
pre { background: #f7f7f7; padding: 6pt; border: 1px solid #eee; overflow-x: auto; page-break-inside: avoid; }
pre code { background: transparent; }
a { color: #0b57d0; text-decoration: none; }
'@

Set-Content -Path (Join-Path $dist "summary.css") -Value $cssSummary -Encoding UTF8
Set-Content -Path (Join-Path $dist "print.css") -Value $cssFull -Encoding UTF8

$packFiles = @(
  "01-team-and-registration.md",
  "03-architecture-and-security-{0}.md",
  "04-business-pitch-{0}.md",
  "05-demo-script-{0}.md",
  "06-dx-interview-notes.md",
  "07-submission-checklist.md",
  "08-email-templates.md"
)

foreach ($lang in @("ES", "EN")) {
  $summarySrc = Join-Path $root "02-project-one-pager-$lang.md"
  $summaryMd = Join-Path $dist "Traccion-Summary-$lang.md"
  Copy-Item $summarySrc $summaryMd -Force

  $parts = @()
  foreach ($f in $packFiles) {
    $name = if ($f -like "*{0}*") { $f -f $lang } else { $f }
    $path = Join-Path $root $name
    if (Test-Path $path) {
      $parts += Get-Content $path -Raw
      $parts += "`n`n---`n`n"
    }
  }
  $packMd = Join-Path $dist "Traccion-Pack-$lang.md"
  Set-Content -Path $packMd -Value ($parts -join "") -Encoding UTF8

  foreach ($item in @(
    @{ Name = "Traccion-Summary-$lang"; Md = $summaryMd; Css = (Join-Path $dist "summary.css") },
    @{ Name = "Traccion-Pack-$lang"; Md = $packMd; Css = (Join-Path $dist "print.css") }
  )) {
    $name = $item.Name
    $md = $item.Md
    $css = $item.Css
    $docx = Join-Path $dist "$name.docx"
    $html = Join-Path $dist "$name.html"
    $pdf = Join-Path $dist "$name.pdf"

    Write-Host "DOCX $name"
    pandoc $md -o $docx --standalone

    Write-Host "HTML $name"
    pandoc $md -o $html --standalone --embed-resources --css $css --metadata pagetitle="Tracción — $name"

    Write-Host "PDF  $name"
    $uri = "file:///" + (($dist -replace "\\", "/") + "/$name.html")
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    & $chrome --headless=new --disable-gpu --no-pdf-header-footer --user-data-dir=$profile --print-to-pdf=$pdf $uri 2>&1 | Out-Null
    $ErrorActionPreference = $prev
    if (-not (Test-Path $pdf)) { throw "PDF failed: $pdf" }
  }
}

$zip = Join-Path $dist "Traccion-Submission-Pack-ES-EN.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
$zipItems = Get-ChildItem $dist -File | Where-Object { $_.Name -like "Traccion-*" -and $_.Extension -ne ".png" }
Compress-Archive -Path $zipItems.FullName -DestinationPath $zip -Force

Write-Host "`nBuilt:"
Get-ChildItem $dist -Filter "Traccion-*" | Sort-Object Name | Select-Object Name, Length | Format-Table -AutoSize
