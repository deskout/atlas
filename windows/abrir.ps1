# Lo que hace el acceso directo de Atlas: comprobar actualizaciones, arrancar Docker, arrancar Atlas
# y abrirlo en una ventana propia (Edge o Chrome en modo app: sin pestañas ni barra de direcciones).
#   -Actualizado   avisa de que se acaba de actualizar, con las novedades que deja actualizar_app.ps1
#   -SinComprobar  no busca actualizaciones (tras una actualización fallida)
# Sin consola: avisa con notificaciones y diálogos. Log: %LOCALAPPDATA%\Atlas\Atlas.log
param([switch] $Actualizado, [switch] $SinComprobar)
. "$PSScriptRoot\comun.ps1"
Set-Location $AtlasDir
Log "=== abrir.ps1 $(if ($Actualizado) { '-Actualizado' }) $(if ($SinComprobar) { '-SinComprobar' })"

function Die($m) {
  Log "ERROR: $m"
  Close-Notify
  $r = Show-Message "$m`n`n¿Abrir el log?" 'Atlas no ha podido arrancar' 'Error' 'YesNo'
  if ("$r" -eq 'Yes') { Start-Process notepad $LogFile }
  exit 1
}

if (Test-Updating) {
  # Abierto a mitad de una actualización: ya se abrirá solo al terminar
  Show-Message 'Atlas se está actualizando: se abrirá solo al terminar.' | Out-Null
  exit 0
}

if ($Actualizado) {
  $msg = 'Ya tienes la última versión.'
  if (Test-Path $NewsFile) {
    $news = (Get-Content $NewsFile -Raw -Encoding UTF8)
    Remove-Item $NewsFile -ErrorAction SilentlyContinue
    if ($news) { $msg += "`n`nNovedades:`n$($news.Trim())" }
  }
  # En segundo plano: que no frene el arranque
  Start-Job -ScriptBlock {
    param($t)
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show($t, 'Atlas actualizado', 'OK', 'Information') | Out-Null
  } -ArgumentList $msg | Out-Null
} elseif (-not $SinComprobar) {
  $changes = @(Get-PendingUpdates)
  if ($changes.Count -gt 0) {
    $list = ($changes | ForEach-Object { "• $_" }) -join "`n"
    $r = Show-Message "$list`n`nAtlas se actualizará y se volverá a abrir. Puede tardar unos minutos.`n`n¿Actualizar ahora?" `
      'Hay una actualización de Atlas' 'Question' 'YesNo'
    if ("$r" -eq 'Yes') {
      Log 'El usuario acepta actualizar'
      # En una ventana visible: se ve el progreso y, si falla, el motivo
      Start-Process powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSScriptRoot\actualizar_app.ps1`""
      exit 0
    }
  }
}

$cfg = Read-Env
if (-not $cfg) { Die 'Falta la configuración (.env). Ejecuta windows\instalar.cmd una vez.' }
$url = "http://localhost:$($cfg.ATLAS_PORT)"

# 1. Docker
$why = Start-DockerIfNeeded
if ($why) { Die $why }

# 2. Arrancar (si las imágenes no existen, compose las construye)
$up = $false
try { $up = (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 } catch { }
if (-not $up) {
  Notify 'Arrancando Atlas…'
  docker compose up -d --wait *>> $LogFile
  if ($LASTEXITCODE -ne 0) { Die 'Docker no ha podido arrancar Atlas. Mira el log para ver el motivo.' }
}
Close-Notify

# 3. Abrir en una ventana propia con el primer navegador Chromium que haya (Edge viene con Windows)
$browsers = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { $_ -and (Test-Path $_) }
if ($browsers) {
  Start-Process -FilePath @($browsers)[0] -ArgumentList "--app=$url"
} else {
  Start-Process $url
}
# Que el aviso de "actualizado" no se pierda al terminar este proceso
Get-Job | Wait-Job | Out-Null
