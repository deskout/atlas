# Crea el acceso directo "Atlas" en el menú Inicio y en el escritorio: ejecuta windows\abrir.ps1
# de esta carpeta, sin ventana de consola, con el icono de Atlas.
# Si mueves la carpeta de Atlas, vuelve a ejecutarlo. actualizar.ps1 también lo hace.
$target = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$abrir = Join-Path $PSScriptRoot 'abrir.ps1'
$ico = Join-Path $PSScriptRoot 'Atlas.ico'

$shell = New-Object -ComObject WScript.Shell
$places = @(
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Atlas.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Atlas.lnk')
)
foreach ($lnk in $places) {
  $s = $shell.CreateShortcut($lnk)
  $s.TargetPath = $target
  $s.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$abrir`""
  $s.WorkingDirectory = Split-Path -Parent $PSScriptRoot
  $s.IconLocation = "$ico,0"
  $s.Description = 'Atlas'
  # 7 = minimizada: que la consola no se vea ni un instante antes de ocultarse
  $s.WindowStyle = 7
  $s.Save()
}
Write-Host "  + Acceso directo creado en el menú Inicio y en el escritorio" -ForegroundColor Green
