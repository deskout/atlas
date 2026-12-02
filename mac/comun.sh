# Lo comparten abrir.sh y actualizar_app.sh (se carga con "source"): PATH, avisos y arranque de Docker.
# Espera estar en la carpeta de Atlas y que $LOG esté definido.

# Abierta desde el Finder no hay PATH de la terminal: añadimos donde suelen estar docker, git, gh y Postgres
PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.rd/bin:/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"
for d in /opt/homebrew/opt/postgresql@*/bin /Library/PostgreSQL/*/bin; do [[ -d "$d" ]] && PATH="$PATH:$d"; done
export PATH

APP="$HOME/Applications/Atlas.app"
# Lo crea actualizar_app.sh mientras actualiza (con su PID dentro)
UPDATE_LOCK="$HOME/Library/Caches/Atlas-actualizando.pid"

updating() { [[ -f "$UPDATE_LOCK" ]] && kill -0 "$(cat "$UPDATE_LOCK")" 2>/dev/null; }

notify() { osascript -e "display notification \"$1\" with title \"Atlas\""; }

# Diálogo de error con "Ver log"; $1 = título, $2 = mensaje
alert_error() {
  local r
  r=$(osascript -e 'tell me to activate' \
    -e "display alert \"$1\" message \"$2\" buttons {\"Ver log\", \"Cerrar\"} default button \"Cerrar\"" \
    -e 'button returned of result' 2>/dev/null)
  [[ "$r" == "Ver log" ]] && open -a Console "$LOG"
}

# Arranca Docker si no lo está. Devuelve 1 (con el motivo en $DOCKER_ERROR) si no lo consigue.
ensure_docker() {
  docker info >/dev/null 2>&1 && return 0
  notify "Arrancando Docker…"
  if ! { open -a "Rancher Desktop" || open -a OrbStack || open -a Docker; } 2>/dev/null; then
    DOCKER_ERROR="No encuentro Rancher Desktop, OrbStack ni Docker Desktop."
    return 1
  fi
  for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && return 0; sleep 3; done
  DOCKER_ERROR="Docker no ha arrancado en 3 minutos. Ábrelo a mano y vuelve a abrir Atlas."
  return 1
}

# Busca en GitHub commits que aún no estén aquí y los escribe (uno por línea, como mucho 15).
# Sin red, sin sesión de GitHub o si tarda más de 15 s, no escribe nada: Atlas arranca igual.
pending_updates() {
  git rev-parse '@{u}' >/dev/null 2>&1 || return 0
  # Nunca pedir usuario/contraseña: no hay terminal donde escribirlos
  GIT_TERMINAL_PROMPT=0 git fetch --quiet &
  local pid=$!
  for _ in $(seq 1 30); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null
    echo "No se ha podido consultar GitHub en 15 s: sigo sin comprobar actualizaciones" >&2
    return 0
  fi
  wait "$pid" || { echo "git fetch ha fallado: sigo sin comprobar actualizaciones" >&2; return 0; }
  git log --format='%s' -n 15 'HEAD..@{u}'
}
