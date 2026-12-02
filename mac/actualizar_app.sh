#!/usr/bin/env bash
# Actualiza Atlas desde la app (cuando el usuario acepta el aviso de actualización al abrirla):
# espera a que la app se cierre, arranca Docker, ejecuta ./actualizar.sh (backup, git pull, reconstruir
# y volver a crear Atlas.app) y vuelve a abrir la app, que avisa de que se ha actualizado.
#   $1 (opcional): PID de la app, para esperar a que termine antes de tocar nada
# Log: ~/Library/Logs/Atlas.log
#
# Todo va dentro de main: bash lee el script entero antes de empezar, así que el git pull puede
# cambiar este mismo fichero sin romper la ejecución.
main() {
  set -uo pipefail
  cd "$(dirname "$0")/.."

  LOG="$HOME/Library/Logs/Atlas.log"
  exec >>"$LOG" 2>&1
  echo; echo "=== $(date '+%F %T') actualizar_app.sh ==="

  source mac/comun.sh

  # Mientras dura, abrir.sh no arranca Atlas (lo haría a medias con la versión vieja)
  echo $$ > "$UPDATE_LOCK"
  trap 'rm -f "$UPDATE_LOCK"' EXIT

  local app_pid="${1:-}"
  if [[ -n "$app_pid" ]]; then
    for _ in $(seq 1 40); do kill -0 "$app_pid" 2>/dev/null || break; sleep 0.25; done
  fi

  notify "Actualizando Atlas… Se volverá a abrir al terminar (puede tardar unos minutos)."

  if ! ensure_docker; then
    echo "ERROR: $DOCKER_ERROR"
    alert_error "No se ha podido actualizar Atlas" "$DOCKER_ERROR"
    exit 1
  fi

  local changes
  changes=$(git log --format='• %s' -n 15 'HEAD..@{u}' 2>/dev/null)

  if ./actualizar.sh; then
    rm -f "$UPDATE_LOCK"
    open "$APP" --args --actualizado "$changes"
  else
    echo "ERROR: actualizar.sh ha fallado"
    rm -f "$UPDATE_LOCK"
    alert_error "No se ha podido actualizar Atlas" "Atlas se abrirá con la versión que tenías. Mira el log para ver el motivo."
    open "$APP"
  fi
  exit 0
}

main "$@"
