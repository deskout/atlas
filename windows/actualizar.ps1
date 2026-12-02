# Actualiza Atlas a la última versión de GitHub: backup de las BD, git pull y reconstruir.
# Uso: doble clic en windows\actualizar.cmd (o .\windows\actualizar.ps1 desde PowerShell).
# Lo normal es no necesitarlo: al abrir Atlas, si hay versión nueva, pregunta y lo hace solo.
. "$PSScriptRoot\comun.ps1"
Set-Location $AtlasDir

$cfg = Read-Env
if (-not $cfg) { Fail 'No hay .env: ejecuta primero windows\instalar.cmd' }
$why = Start-DockerIfNeeded
Close-Notify
if ($why) { Fail $why }

Write-Host 'Buscando cambios…'
git fetch --quiet
if ($LASTEXITCODE -ne 0) { Fail 'No he podido consultar GitHub (¿hay red y sesión de gh?).' }
if ((git rev-list --count 'HEAD..@{u}') -eq '0') {
  Ok 'Ya tienes la última versión'
  # Por si el código se bajó a mano con git pull: reconstruir (con la caché de Docker, si no cambió nada es rápido)
  docker compose up -d --build --wait *> $null
  if ($LASTEXITCODE -ne 0) { Fail 'Docker no ha podido arrancar Atlas.' }
  Ok "Atlas en marcha: http://localhost:$($cfg.ATLAS_PORT)"
  exit 0
}
git log --oneline 'HEAD..@{u}' | ForEach-Object { "    $_" }

# Al arrancar, la versión nueva puede migrar las tablas: antes, un backup de la principal y de cada espacio
if (Has-Command pg_dump) {
  $env:PGPASSWORD = $cfg.DB_PASSWORD
  $dir = Join-Path (Resolve-AtlasPath $cfg.BACKUP_DIR) "antes_de_actualizar_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $dbs = psql -h localhost -p $cfg.DB_PORT -U $cfg.DB_USERNAME -X -At -d postgres `
    -c "select datname from pg_database where datname = '$($cfg.DB_NAME)' or datname like '$($cfg.DB_NAME)\_%'"
  if ($LASTEXITCODE -ne 0) { Fail 'No he podido listar las BD para el backup: no actualizo.' }
  foreach ($db in @($dbs)) {
    if (-not $db) { continue }
    pg_dump -h localhost -p $cfg.DB_PORT -U $cfg.DB_USERNAME -Fc -f (Join-Path $dir "$db.dump") $db
    if ($LASTEXITCODE -ne 0) { Fail "Falló el backup de '$db': no actualizo." }
  }
  Ok "Backup en $dir"
} else {
  Warn 'No encuentro pg_dump: actualizo sin backup previo'
}

git pull --ff-only --quiet
if ($LASTEXITCODE -ne 0) { Fail "No he podido bajar los cambios (¿hay ficheros modificados a mano? mira 'git status')." }
Ok 'Código actualizado'

Write-Host '  Reconstruyendo…'
docker compose up -d --build --wait
if ($LASTEXITCODE -ne 0) { Fail 'Atlas no ha arrancado con la versión nueva (docker compose logs backend).' }
docker image prune -f *> $null
# Con el script ya actualizado: por si cambió el acceso directo o el icono
& powershell -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\crear_acceso.ps1"
Ok "Atlas actualizado: http://localhost:$($cfg.ATLAS_PORT)"
