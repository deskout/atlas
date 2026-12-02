# Actualiza Atlas desde el acceso directo (cuando el usuario acepta el aviso de actualización al abrirlo):
# ejecuta actualizar.ps1 (backup, git pull, reconstruir y volver a crear el acceso directo) en esta
# ventana, para que se vea el progreso, y vuelve a abrir Atlas, que avisa de que se ha actualizado.
# PowerShell lee el script entero antes de empezar, así que el git pull puede cambiarlo sin romper nada.
. "$PSScriptRoot\comun.ps1"
Set-Location $AtlasDir
$Host.UI.RawUI.WindowTitle = 'Actualizando Atlas'
Log '=== actualizar_app.ps1'

# Mientras dura, abrir.ps1 no arranca Atlas (lo haría a medias con la versión vieja)
Set-Content -Path $UpdateLock -Value $PID
try {
  $changes = (git log --format='• %s' -n 15 'HEAD..@{u}' 2>$null) -join "`n"

  Write-Host 'Actualizando Atlas. Se volverá a abrir al terminar (puede tardar unos minutos).' -ForegroundColor White
  Write-Host ''
  # En otro proceso: si falla, su "exit" no cierra esta ventana
  & powershell -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\actualizar.ps1"
  $ok = $LASTEXITCODE -eq 0
} finally {
  Remove-Item $UpdateLock -ErrorAction SilentlyContinue
}

$abrir = "`"$PSScriptRoot\abrir.ps1`""
if ($ok) {
  Log 'Actualización terminada'
  # Las novedades van en un fichero: pasarlas por la línea de comandos rompería las comillas
  [IO.File]::WriteAllText($NewsFile, $changes, (New-Object Text.UTF8Encoding $false))
  Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', $abrir, '-Actualizado'
} else {
  Log 'ERROR: actualizar.ps1 ha fallado'
  Write-Host ''
  Write-Host 'No se ha podido actualizar. Atlas se abrirá con la versión que tenías.' -ForegroundColor Red
  Read-Host 'Pulsa Intro para cerrar'
  Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', $abrir, '-SinComprobar'
}
