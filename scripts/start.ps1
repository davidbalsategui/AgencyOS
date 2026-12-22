# Arranca AgencyOS en local: panel en http://localhost:3000 y, si se indica, la web de un proyecto.
# Uso (desde la raíz):  powershell -File scripts\start.ps1 [-Web clinica-aurea] [-Rebuild]
# Ctrl+C detiene ambos. No cambia la política de ejecución ni ningún ajuste del sistema.
param([string]$Web = "", [switch]$Rebuild)

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
$env:NEXT_TELEMETRY_DISABLED = "1"

$major = [int]((node -p "process.versions.node").Split(".")[0])
if ($major -lt 24) { throw "Se necesita Node.js 24 o superior." }
if (-not (Test-Path "node_modules")) { npm ci; if ($LASTEXITCODE) { throw "Falló npm ci." } }
if ($Rebuild -or -not (Test-Path "apps\dashboard\.next\BUILD_ID")) {
  npm run build
  if ($LASTEXITCODE) { throw "Falló la compilación del panel." }
}

$preview = $null
try {
  if ($Web) {
    if ($Web -notmatch "^[a-z0-9-]+$") { throw "Identificador de proyecto no válido." }
    $site = Join-Path $root "projects\$Web\website"
    $astro = Join-Path $site "node_modules\astro\bin\astro.mjs"
    if (-not (Test-Path $astro) -or -not (Test-Path (Join-Path $site "dist"))) {
      throw "La web de $Web no está preparada. Ejecuta antes: npm run website -- check $Web"
    }
    $preview = Start-Process node -ArgumentList "`"$astro`"", "preview", "--port", "4322" -WorkingDirectory $site -PassThru -NoNewWindow
    Write-Host "Web de ${Web}: http://localhost:4322"
  }
  Write-Host "Panel: http://localhost:3000  (Ctrl+C para detener)"
  npm run start
}
finally {
  if ($preview -and -not $preview.HasExited) { Stop-Process -Id $preview.Id -Confirm:$false }
}
