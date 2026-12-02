# Lo ejecuta instalar.ps1 como administrador cuando el contenedor no llega a Postgres:
# permite a la red virtual de Docker/WSL entrar en Postgres con contraseña y reinicia el servicio.
# No abre Postgres a la red de casa/oficina: la regla del firewall es solo para las interfaces de WSL.
param(
  [Parameter(Mandatory)] [string] $HbaFile,
  [Parameter(Mandatory)] [string] $Range,
  [Parameter(Mandatory)] [string] $Port,
  [Parameter(Mandatory)] [string] $User
)
$ErrorActionPreference = 'Stop'
try {
  # 1. pg_hba.conf: una línea para la red de Docker (con contraseña), si no está ya
  $line = "host    all    $User    $Range    scram-sha-256"
  $content = Get-Content $HbaFile -Raw
  if ($content -notmatch [regex]::Escape($Range)) {
    $sep = if ($content.EndsWith("`n")) { '' } else { "`r`n" }
    Add-Content -Path $HbaFile -Value "$sep# Atlas: contenedores de Docker (red virtual de WSL)`r`n$line" -Encoding ASCII
    Write-Host "Añadido a $($HbaFile): $line"
  }

  # 2. Firewall: el puerto de Postgres solo desde las interfaces virtuales de WSL/Docker
  $name = 'Atlas - Postgres desde Docker'
  Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  $ifaces = @(Get-NetAdapter -IncludeHidden -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like 'vEthernet (WSL*' } | ForEach-Object { $_.Name })
  if ($ifaces.Count -gt 0) {
    New-NetFirewallRule -DisplayName $name -Direction Inbound -Protocol TCP -LocalPort $Port `
      -RemoteAddress $Range -InterfaceAlias $ifaces -Action Allow | Out-Null
  } else {
    # Sin interfaz de WSL a la vista: solo para el rango de Docker y en redes privadas o de dominio
    New-NetFirewallRule -DisplayName $name -Direction Inbound -Protocol TCP -LocalPort $Port `
      -RemoteAddress $Range -Profile Private, Domain -Action Allow | Out-Null
  }
  Write-Host "Regla de firewall creada: $name"

  # 3. Reiniciar Postgres para que lea el pg_hba.conf nuevo
  Get-Service -Name 'postgresql*' | Where-Object Status -eq 'Running' | Restart-Service -Force
  Write-Host 'Postgres reiniciado'
  exit 0
} catch {
  Write-Host "ERROR: $_" -ForegroundColor Red
  Read-Host 'Pulsa Intro para cerrar'
  exit 1
}
