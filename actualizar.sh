#!/usr/bin/env bash
# Actualiza Atlas a la última versión de GitHub: backup de las BD, git pull y reconstruir.
set -euo pipefail
cd "$(dirname "$0")"

ok()   { printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$1"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$1"; exit 1; }

# Rancher Desktop deja sus binarios en ~/.rd/bin, que no siempre está en el PATH
[[ -d "$HOME/.rd/bin" ]] && PATH="$PATH:$HOME/.rd/bin"
[[ -f .env ]] || fail "No hay .env: ejecuta primero ./instalar.sh"
set -a; source .env; set +a
DB_PORT=${DB_PORT:-5432}
ATLAS_PORT=${ATLAS_PORT:-4280}

echo "Buscando cambios…"
git fetch --quiet
if [[ "$(git rev-list --count 'HEAD..@{u}')" == 0 ]]; then
  ok "Ya tienes la última versión"
  # Por si el código se bajó a mano con git pull: reconstruir (con la caché de Docker, si no cambió nada es rápido)
  docker compose up -d --build --wait >/dev/null || fail "Docker no ha podido arrancar Atlas."
  # La app también: si no, en el Mac donde se desarrolla se quedaría con una versión vieja de mac/Atlas.swift
  ./mac/crear_app.sh
  ok "Atlas en marcha: http://localhost:$ATLAS_PORT"
  exit 0
fi
git log --oneline HEAD..'@{u}' | sed 's/^/    /'

# Al arrancar, la versión nueva puede migrar las tablas: antes, un backup de la principal y de cada espacio
if command -v pg_dump >/dev/null; then
  export PGPASSWORD="${DB_PASSWORD:-}"
  dir="${BACKUP_DIR:-./backups}/antes_de_actualizar_$(date +%Y%m%d_%H%M%S)"
  mkdir -p "$dir"
  dbs=$(psql -h localhost -p "$DB_PORT" -U "$DB_USERNAME" -X -At -d postgres \
        -c "select datname from pg_database where datname = '$DB_NAME' or datname like '${DB_NAME}\_%'")
  for db in $dbs; do
    pg_dump -h localhost -p "$DB_PORT" -U "$DB_USERNAME" -Fc -f "$dir/$db.dump" "$db" \
      || fail "Falló el backup de '$db': no actualizo."
  done
  ok "Backup en $dir"
else
  warn "No encuentro pg_dump: actualizo sin backup previo"
fi

git pull --ff-only --quiet || fail "No he podido bajar los cambios (¿hay ficheros modificados a mano? mira 'git status')."
ok "Código actualizado"

echo "  Reconstruyendo…"
docker compose up -d --build --wait
docker image prune -f >/dev/null
./mac/crear_app.sh
ok "Atlas actualizado: http://localhost:$ATLAS_PORT"
