#!/usr/bin/env bash
# Lo que hace Atlas.app al abrirla: arrancar Docker, ofrecer actualizar si hay versión nueva,
# arrancar Atlas y abrirlo en el navegador. Sin terminal: avisa con notificaciones y diálogos.
# Log: ~/Library/Logs/Atlas.log
set -uo pipefail
cd "$(dirname "$0")/.."

LOG="$HOME/Library/Logs/Atlas.log"
exec >>"$LOG" 2>&1
echo; echo "=== $(date '+%F %T') ==="

# Abierta desde el Finder no hay PATH de la terminal: añadimos donde suelen estar docker, git y Postgres
PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.rd/bin:/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"
for d in /opt/homebrew/opt/postgresql@*/bin /Library/PostgreSQL/*/bin; do [[ -d "$d" ]] && PATH="$PATH:$d"; done
export PATH
# Que git no se quede esperando una contraseña que nadie va a escribir
export GIT_TERMINAL_PROMPT=0

notify() { osascript -e "display notification \"$1\" with title \"Atlas\""; }
ask() {  # ask "mensaje" "botón no" "botón sí" -> 0 si pulsa el botón sí
  local r
  r=$(osascript -e 'tell me to activate' \
    -e "display dialog \"$1\" with title \"Atlas\" buttons {\"$2\", \"$3\"} default button \"$3\"" \
    -e 'button returned of result' 2>/dev/null)
  [[ "$r" == "$3" ]]
}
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

# 2. ¿Versión nueva? Si no hay internet o falla, se sigue con la que hay
if git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=10 fetch --quiet; then
  nuevos=$(git rev-list --count 'HEAD..@{u}')
  if (( nuevos > 0 )) && ask "Hay una versión nueva de Atlas. ¿Actualizar ahora?\n\nTarda unos minutos; antes se hace un backup de tus datos." "Más tarde" "Actualizar"; then
    notify "Actualizando Atlas… te aviso al terminar"
    ./actualizar.sh || die "Ha fallado la actualización. Tus datos no se han tocado: hay un backup en la carpeta backups."
    notify "Atlas actualizado"
  fi
else
  echo "No se ha podido buscar actualizaciones (¿sin internet?): sigo con la versión actual"
fi

# 3. Arrancar (si las imágenes no existen, compose las construye)
if ! curl -sf -o /dev/null "$URL"; then
  notify "Arrancando Atlas…"
  docker compose up -d --wait || die "Docker no ha podido arrancar Atlas. Mira el log para ver el motivo."
fi

open "$URL"
