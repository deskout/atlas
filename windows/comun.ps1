# Lo comparten todos los scripts de windows\ (se carga con ". $PSScriptRoot\comun.ps1"):
# PATH, mensajes, lectura del .env, Docker y Postgres.
# Compatible con Windows PowerShell 5.1 (el que trae Windows) y con PowerShell 7.

# Carpeta de Atlas (la de encima de windows\)
$AtlasDir = Split-Path -Parent $PSScriptRoot
# Log y ficheros de estado de las actualizaciones
$DataDir = Join-Path $env:LOCALAPPDATA 'Atlas'
New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
$LogFile = Join-Path $DataDir 'Atlas.log'
# Marca de "actualizando" (la deja actualizar_app.ps1 con su PID dentro)
$UpdateLock = Join-Path $DataDir 'actualizando.pid'
# Novedades de la última actualización (las escribe actualizar_app.ps1 y las enseña abrir.ps1)
$NewsFile = Join-Path $DataDir 'novedades.txt'

# Versión mayor de pg_dump que trae la imagen del backend (ver atlas_back/Dockerfile)
$PgDumpMajor = 17

# Que los acentos se vean bien en la consola
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }

# --- PATH: donde suelen estar docker, git, gh y Postgres (abierto desde el menú Inicio no hay PATH de terminal) ---
$extra = @(
  "$env:ProgramFiles\Docker\Docker\resources\bin",
  "$env:LOCALAPPDATA\Programs\Rancher Desktop\resources\resources\win32\bin",
  "$env:ProgramFiles\Rancher Desktop\resources\resources\win32\bin",
  "$env:ProgramFiles\Git\cmd",
  "$env:ProgramFiles\GitHub CLI"
)
# Postgres: la versión más alta instalada
$pgBin = Get-ChildItem "$env:ProgramFiles\PostgreSQL\*\bin" -Directory -ErrorAction SilentlyContinue |
  Sort-Object { [int]($_.Parent.Name -replace '\D', '') } -Descending | Select-Object -First 1
if ($pgBin) { $extra += $pgBin.FullName }
foreach ($d in $extra) {
  if ((Test-Path $d) -and (($env:Path -split ';') -notcontains $d)) { $env:Path = "$env:Path;$d" }
}

# --- Mensajes en la consola ---
function Ok($m)   { Write-Host "  + $m" -ForegroundColor Green }
function Warn($m) { Write-Host "  ! $m" -ForegroundColor Yellow }
function Fail($m) { Write-Host "  x $m" -ForegroundColor Red; exit 1 }
function Step($m) { Write-Host ""; Write-Host $m -ForegroundColor White }

function Has-Command($name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }

# --- Log (para abrir.ps1 y actualizar_app.ps1, que no tienen consola visible) ---
function Log($m) { Add-Content -Path $LogFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m" -Encoding UTF8 }

# --- Diálogos ---
function Show-Message($text, $title = 'Atlas', $icon = 'Information', $buttons = 'OK') {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show($text, $title, $buttons, $icon)
}

# Aviso en la bandeja del sistema que no bloquea (desaparece solo)
$script:TrayIcon = $null
function Notify($m) {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    if (-not $script:TrayIcon) {
      $script:TrayIcon = New-Object System.Windows.Forms.NotifyIcon
      $ico = Join-Path $PSScriptRoot 'Atlas.ico'
      $script:TrayIcon.Icon = if (Test-Path $ico) { New-Object System.Drawing.Icon $ico } else { [System.Drawing.SystemIcons]::Information }
      $script:TrayIcon.Text = 'Atlas'
      $script:TrayIcon.Visible = $true
    }
    $script:TrayIcon.ShowBalloonTip(5000, 'Atlas', $m, 'Info')
  } catch { }
  Log $m
}
function Close-Notify { if ($script:TrayIcon) { $script:TrayIcon.Dispose(); $script:TrayIcon = $null } }

# --- .env ---
# Lee el .env (KEY=VALUE, sin comillas) y devuelve un hashtable con valores por defecto
function Read-Env {
  $envFile = Join-Path $AtlasDir '.env'
  if (-not (Test-Path $envFile)) { return $null }
  $cfg = @{ DB_NAME = 'atlas'; DB_PORT = '5432'; DB_USERNAME = ''; DB_PASSWORD = ''; ATLAS_PORT = '4280';
            BACKUP_DIR = './backups'; BRAIN_DIR = './cerebro' }
  foreach ($line in Get-Content $envFile -Encoding UTF8) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$') {
      $v = $Matches[2].Trim()
      if ($v -ne '') { $cfg[$Matches[1]] = $v } elseif ($Matches[1] -eq 'DB_PASSWORD') { $cfg['DB_PASSWORD'] = '' }
    }
  }
  $cfg
}

# Ruta del .env (relativa a la carpeta de Atlas, como hace docker compose) a ruta absoluta
function Resolve-AtlasPath($p) {
  if ([IO.Path]::IsPathRooted($p)) { $p } else { [IO.Path]::GetFullPath((Join-Path $AtlasDir $p)) }
}

# --- Docker ---
function Test-Docker { docker info *> $null; $LASTEXITCODE -eq 0 }

# Arranca Docker Desktop o Rancher Desktop si no lo está. Devuelve $null si va bien o el motivo si no.
function Start-DockerIfNeeded {
  if ((Has-Command docker) -and (Test-Docker)) { return $null }
  $apps = @(
    "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe",
    "$env:LOCALAPPDATA\Programs\Rancher Desktop\Rancher Desktop.exe",
    "$env:ProgramFiles\Rancher Desktop\Rancher Desktop.exe"
  ) | Where-Object { Test-Path $_ }
  if (-not $apps) { return 'No encuentro Docker Desktop ni Rancher Desktop. Instala uno de los dos.' }
  Notify 'Arrancando Docker (puede tardar un par de minutos)…'
  Start-Process -FilePath @($apps)[0]
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 3
    if ((Has-Command docker) -and (Test-Docker)) { return $null }
  }
  'Docker no ha arrancado en 3 minutos. Ábrelo a mano y vuelve a intentarlo.'
}

# --- Git ---
# Busca en GitHub commits que aún no estén aquí y devuelve sus títulos (como mucho 15).
# Sin red, sin sesión de GitHub o si tarda más de 15 s, no devuelve nada: Atlas arranca igual.
function Get-PendingUpdates {
  Push-Location $AtlasDir
  try {
    git rev-parse '@{u}' *> $null
    if ($LASTEXITCODE -ne 0) { return @() }
    # Nunca pedir usuario/contraseña: no hay terminal donde escribirlos
    $env:GIT_TERMINAL_PROMPT = '0'; $env:GCM_INTERACTIVE = 'never'
    $p = Start-Process git -ArgumentList 'fetch', '--quiet' -WorkingDirectory $AtlasDir -WindowStyle Hidden -PassThru
    if (-not $p.WaitForExit(15000)) {
      try { $p.Kill() } catch { }
      Log 'No se ha podido consultar GitHub en 15 s: sigo sin comprobar actualizaciones'
      return @()
    }
    if ($p.ExitCode -ne 0) { Log 'git fetch ha fallado: sigo sin comprobar actualizaciones'; return @() }
    @(git log --format='%s' -n 15 'HEAD..@{u}')
  } finally { Pop-Location }
}

function Test-Updating {
  if (-not (Test-Path $UpdateLock)) { return $false }
  $id = (Get-Content $UpdateLock -ErrorAction SilentlyContinue | Select-Object -First 1)
  [bool]($id -and (Get-Process -Id $id -ErrorAction SilentlyContinue))
}
