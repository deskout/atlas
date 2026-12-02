#!/usr/bin/env bash
# Lo que hace Atlas.app al abrirla: arrancar Docker, arrancar Atlas y abrirlo en una ventana propia.
# Con --ventana (lo usa la app compilada, mac/Atlas.swift) no abre nada: escribe la URL por la salida
# estándar y la app la carga en su ventana. Sin argumentos, la abre en el navegador en modo app.
# No toca git: para actualizar, ./actualizar.sh. Sin terminal: avisa con notificaciones y diálogos.
# Log: ~/Library/Logs/Atlas.log
set -uo pipefail
cd "$(dirname "$0")/.."

MODE="${1:-}"
LOG="$HOME/Library/Logs/Atlas.log"
exec 3>&1 >>"$LOG" 2>&1
echo; echo "=== $(date '+%F %T') ==="

# Abierta desde el Finder no hay PATH de la terminal: añadimos donde suelen estar docker, git y Postgres
PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.rd/bin:/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"
for d in /opt/homebrew/opt/postgresql@*/bin /Library/PostgreSQL/*/bin; do [[ -d "$d" ]] && PATH="$PATH:$d"; done
export PATH

notify() { osascript -e "display notification \"$1\" with title \"Atlas\""; }
die() {
  echo "ERROR: $1"
  local r
  r=$(osascript -e 'tell me to activate' \
    -e "display alert \"Atlas no ha podido arrancar\" message \"$1\" buttons {\"Ver log\", \"Cerrar\"} default button \"Cerrar\"" \
    -e 'button returned of result' 2>/dev/null)
  [[ "$r" == "Ver log" ]] && open -a Console "$LOG"
  exit 1
}

[[ -f .env ]] || die "Falta la configuración (.env). Ejecuta ./instalar.sh una vez desde la terminal."
set -a; source .env; set +a
URL="http://localhost:${ATLAS_PORT:-4280}"

# 1. Docker
if ! docker info >/dev/null 2>&1; then
  notify "Arrancando Docker…"
  open -a "Rancher Desktop" 2>/dev/null || open -a OrbStack 2>/dev/null || open -a Docker 2>/dev/null \
    || die "No encuentro Rancher Desktop, OrbStack ni Docker Desktop."
  for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 3; done
  docker info >/dev/null 2>&1 || die "Docker no ha arrancado en 3 minutos. Ábrelo a mano y vuelve a abrir Atlas."
fi

# 2. Arrancar (si las imágenes no existen, compose las construye)
if ! curl -sf -o /dev/null "$URL"; then
  notify "Arrancando Atlas…"
  docker compose up -d --wait || die "Docker no ha podido arrancar Atlas. Mira el log para ver el motivo."
fi

# 3. Abrir: la app compilada carga la URL en su ventana
if [[ "$MODE" == "--ventana" ]]; then
  echo "$URL" >&3
  exit 0
fi

# Sin la app compilada (no había swiftc al crearla): en una ventana propia (modo "app": sin pestañas ni barra de direcciones) con el primer
#    navegador Chromium que haya; si no hay ninguno, en el navegador por defecto
for browser in "Google Chrome" "Microsoft Edge" "Brave Browser" "Chromium"; do
  if open -Ra "$browser" 2>/dev/null; then
    open -na "$browser" --args --app="$URL" && exit 0
  fi
done
open "$URL"
