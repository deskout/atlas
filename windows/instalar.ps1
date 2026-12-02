# Instala Atlas en este Windows: comprueba Docker y Postgres, crea el .env y la BD, arranca la app
# y crea el acceso directo en el menú Inicio y el escritorio.
# Se puede volver a ejecutar sin problema: no pisa un .env que ya exista ni borra datos.
# Uso: doble clic en windows\instalar.cmd (o .\windows\instalar.ps1 desde PowerShell)
. "$PSScriptRoot\comun.ps1"
Set-Location $AtlasDir

function Invoke-Psql($db, $sql) {
  $out = & psql -h localhost -p $cfg.DB_PORT -U $cfg.DB_USERNAME -X -At -d $db -c $sql 2>&1
  [pscustomobject]@{ Ok = ($LASTEXITCODE -eq 0); Out = (($out | ForEach-Object { "$_" }) -join "`n").Trim() }
}

Step '1. Docker'
if (-not (Has-Command docker)) {
  $why = Start-DockerIfNeeded
  if ($why) { Fail "$why (Docker Desktop, o Rancher Desktop con el motor dockerd/moby) y vuelve a ejecutar el instalador." }
}
if (-not (Test-Docker)) {
  Warn 'Docker no está arrancado; intento abrirlo (puede tardar un par de minutos)…'
  $why = Start-DockerIfNeeded
  Close-Notify
  if ($why) { Fail $why }
}
docker compose version *> $null
if ($LASTEXITCODE -ne 0) { Fail "Falta 'docker compose'. En Rancher Desktop viene incluido: revisa que el motor sea dockerd (moby)." }
Ok 'Docker funcionando'

Step '2. Git'
if (-not (Has-Command git)) { Fail 'No encuentro git. Instálalo (winget install Git.Git) y vuelve a ejecutar el instalador.' }
Ok 'Git instalado'

Step '3. PostgreSQL'
if (-not (Has-Command psql)) {
  Fail 'No encuentro psql. Instala PostgreSQL 17 (winget install PostgreSQL.PostgreSQL.17) y vuelve a ejecutar el instalador.'
}
pg_isready -h localhost -q
if ($LASTEXITCODE -ne 0) {
  Fail "Postgres no responde en localhost. Arranca su servicio (services.msc, 'postgresql-x64-17') y vuelve a ejecutar el instalador."
}
Ok 'Postgres responde en localhost'

Step '4. Configuración (.env)'
$envFile = Join-Path $AtlasDir '.env'
if (Test-Path $envFile) {
  Ok '.env ya existe: lo dejo como está'
} else {
  $dbUser = Read-Host '  Usuario de Postgres [postgres]'
  if (-not $dbUser) { $dbUser = 'postgres' }
  $sec = Read-Host '  Contraseña (vacía si no tiene)' -AsSecureString
  $dbPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
  $dbName = Read-Host '  Nombre de la BD [atlas]'
  if (-not $dbName) { $dbName = 'atlas' }
  $text = (Get-Content (Join-Path $AtlasDir '.env.example') -Encoding UTF8 | ForEach-Object {
    if ($_.StartsWith('DB_USERNAME=')) { "DB_USERNAME=$dbUser" }
    elseif ($_.StartsWith('DB_PASSWORD=')) { "DB_PASSWORD=$dbPass" }
    elseif ($_.StartsWith('DB_NAME=')) { "DB_NAME=$dbName" }
    else { $_ }
  }) -join "`n"
  # UTF-8 sin BOM y saltos de línea LF: así lo lee bien docker compose
  [IO.File]::WriteAllText($envFile, $text + "`n", (New-Object Text.UTF8Encoding $false))
  # Solo lo puede leer este usuario de Windows
  icacls $envFile /inheritance:r /grant:r "$($env:USERNAME):(R,W)" *> $null
  Ok '.env creado'
}
$cfg = Read-Env
$env:PGPASSWORD = $cfg.DB_PASSWORD

Step '5. Base de datos'
if (-not (Invoke-Psql postgres 'select 1').Ok) {
  Fail "No puedo entrar en Postgres como '$($cfg.DB_USERNAME)'. Revisa usuario y contraseña en el .env."
}
$exists = Invoke-Psql postgres "select 1 from pg_database where datname = '$($cfg.DB_NAME)'"
if ($exists.Out -eq '1') {
  Ok "La BD '$($cfg.DB_NAME)' ya existe"
} else {
  createdb -h localhost -p $cfg.DB_PORT -U $cfg.DB_USERNAME $cfg.DB_NAME
  if ($LASTEXITCODE -ne 0) { Fail "No he podido crear la BD '$($cfg.DB_NAME)'. Créala a mano (p. ej. desde pgAdmin) y vuelve a ejecutar el instalador." }
  Ok "BD '$($cfg.DB_NAME)' creada (las tablas las crea Atlas al arrancar)"
}

if ((Invoke-Psql postgres 'select rolcreatedb or rolsuper from pg_roles where rolname = current_user').Out -eq 't') {
  Ok "'$($cfg.DB_USERNAME)' puede crear BD (necesario para los espacios)"
} else {
  Warn "'$($cfg.DB_USERNAME)' no puede crear BD: los espacios nuevos fallarán. Arréglalo como superusuario con:"
  Warn "    ALTER ROLE `"$($cfg.DB_USERNAME)`" CREATEDB;"
}

$pgMajor = [int]((Invoke-Psql postgres 'show server_version_num').Out) / 10000
$pgMajor = [math]::Floor($pgMajor)
if ($pgMajor -gt $PgDumpMajor) {
  Warn "Tu Postgres es la versión $pgMajor y Atlas trae pg_dump $($PgDumpMajor):"
  Warn 'los backups y la exportación de espacios no funcionarán hasta actualizar atlas_back/Dockerfile.'
} else {
  Ok "Postgres $pgMajor compatible con los backups"
}

Step '6. Construir Atlas'
New-Item -ItemType Directory -Force -Path (Resolve-AtlasPath $cfg.BACKUP_DIR), (Resolve-AtlasPath $cfg.BRAIN_DIR) | Out-Null
Write-Host '  Construyendo las imágenes (la primera vez tarda unos minutos)…'
docker compose build
if ($LASTEXITCODE -ne 0) { Fail 'No se han podido construir las imágenes de Atlas (mira los mensajes de arriba).' }
Ok 'Imágenes construidas'

Step '7. Conexión de Docker a Postgres'
# Desde el contenedor, Windows es host.docker.internal. Según el Docker, la conexión llega a Postgres
# desde localhost (y entra sin más) o desde la red virtual de WSL (y hay que permitirla en pg_hba.conf
# y en el firewall de Windows).
function Test-DockerToPostgres {
  $out = docker compose run --rm --no-deps -e PGPASSWORD -e PGCONNECT_TIMEOUT=8 --entrypoint psql backend `
    -h host.docker.internal -p $cfg.DB_PORT -U $cfg.DB_USERNAME -d postgres -X -At -c 'select 1' 2>&1
  [pscustomobject]@{ Ok = ($LASTEXITCODE -eq 0); Out = (($out | ForEach-Object { "$_" }) -join "`n") }
}
$test = Test-DockerToPostgres
if ($test.Ok) {
  Ok 'El contenedor llega a Postgres'
} else {
  Warn 'El contenedor no puede entrar en Postgres:'
  $test.Out -split "`n" | Where-Object { $_ -match '\S' } | Select-Object -Last 3 | ForEach-Object { Warn "    $_" }

  # La IP desde la que llega Docker (sale en el error de pg_hba); si no, la de la red de WSL
  $ip = if ($test.Out -match 'host "(\d+\.\d+\.\d+\.\d+)"') { $Matches[1] } else { $null }
  if (-not $ip) {
    $wsl = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceAlias -like 'vEthernet (WSL*' } | Select-Object -First 1
    if ($wsl) { $ip = $wsl.IPAddress }
  }
  # Rango de la red virtual (WSL cambia de IP en cada reinicio, pero dentro de su rango privado)
  $range = if (-not $ip) { '172.16.0.0/12' }
           elseif ($ip -match '^172\.(1[6-9]|2\d|3[01])\.') { '172.16.0.0/12' }
           elseif ($ip -match '^192\.168\.') { '192.168.0.0/16' }
           else { "$ip/32" }

  $hbaQuery = Invoke-Psql postgres 'show hba_file'
  $hba = $hbaQuery.Out
  if (-not $hbaQuery.Ok -or -not $hba) { $hba = "$env:ProgramFiles\PostgreSQL\$pgMajor\data\pg_hba.conf" }

  Write-Host ''
  Write-Host "  Para arreglarlo hay que permitir a Docker ($range) entrar en Postgres con contraseña:"
  Write-Host "    - añadir a $hba la línea:  host all $($cfg.DB_USERNAME) $range scram-sha-256"
  Write-Host "    - abrir el puerto $($cfg.DB_PORT) en el firewall solo para la red virtual de WSL"
  Write-Host '    - reiniciar el servicio de Postgres'
  $r = Read-Host '  ¿Lo hago yo? Windows pedirá permiso de administrador [S/n]'
  if ($r -and $r -notmatch '^[sSyY]') { Fail 'Hazlo a mano y vuelve a ejecutar el instalador.' }

  $fix = Start-Process powershell -Verb RunAs -Wait -PassThru -ArgumentList @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSScriptRoot\permitir_docker_en_postgres.ps1`"",
    '-HbaFile', "`"$hba`"", '-Range', $range, '-Port', $cfg.DB_PORT, '-User', "`"$($cfg.DB_USERNAME)`"")
  if ($fix.ExitCode -ne 0) { Fail 'No se ha podido cambiar la configuración (¿cancelaste el permiso de administrador?).' }

  for ($i = 0; $i -lt 10; $i++) { pg_isready -h localhost -q; if ($LASTEXITCODE -eq 0) { break }; Start-Sleep 2 }
  $test = Test-DockerToPostgres
  if (-not $test.Ok) {
    $test.Out -split "`n" | Where-Object { $_ -match '\S' } | Select-Object -Last 3 | ForEach-Object { Warn "    $_" }
    Fail 'Sigue sin conectar. Revisa el apartado de Windows del README.'
  }
  Ok 'Ahora el contenedor llega a Postgres'
}

Step '8. Arrancar Atlas'
docker compose up -d --wait
if ($LASTEXITCODE -ne 0) {
  Write-Host ''; Write-Host '  Últimas líneas del backend:'
  docker compose logs --tail 20 backend | ForEach-Object { "    $_" }
  Fail 'Atlas no ha arrancado.'
}
Ok 'Atlas en marcha'

Step '9. Acceso directo en el menú Inicio y el escritorio'
& "$PSScriptRoot\crear_acceso.ps1"

$url = "http://localhost:$($cfg.ATLAS_PORT)"
Start-Process $url
Write-Host ''
Write-Host "Listo: $url" -ForegroundColor White
Write-Host 'A partir de ahora abre Atlas desde el menú Inicio o el icono del escritorio (puedes anclarlo a la barra de tareas).'
Write-Host 'Al abrirlo, si hay una versión nueva en GitHub te preguntará si quieres actualizar.'
