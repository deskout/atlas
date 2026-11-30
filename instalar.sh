#!/usr/bin/env bash
# Instala Atlas en este Mac: comprueba Docker y Postgres, crea el .env y la BD, y arranca la app.
# Se puede volver a ejecutar sin problema: no pisa un .env que ya exista ni borra datos.
set -euo pipefail
cd "$(dirname "$0")"

ok()   { printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$1"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$1"; exit 1; }
step() { printf '\n\033[1m%s\033[0m\n' "$1"; }

# Versión mayor de pg_dump que trae la imagen del backend (ver atlas_back/Dockerfile)
PG_DUMP_MAJOR=17

step "1. Docker"
# Rancher Desktop deja sus binarios en ~/.rd/bin, que no siempre está en el PATH
[[ -d "$HOME/.rd/bin" ]] && PATH="$PATH:$HOME/.rd/bin"
if ! command -v docker >/dev/null; then
  command -v nerdctl >/dev/null \
    && fail "Rancher Desktop está en modo containerd. Cámbialo a dockerd (moby) en Preferences → Container Engine y vuelve a ejecutar el script."
  fail "No encuentro Docker. Instala Rancher Desktop (motor dockerd/moby), OrbStack o Docker Desktop y vuelve a ejecutar el script."
fi
if ! docker info >/dev/null 2>&1; then
  warn "Docker no está arrancado; intento abrirlo (puede tardar un par de minutos)…"
  open -a "Rancher Desktop" 2>/dev/null || open -a OrbStack 2>/dev/null || open -a Docker 2>/dev/null || true
  for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 3; done
  docker info >/dev/null 2>&1 || fail "Docker sigue sin responder. Ábrelo a mano y vuelve a ejecutar el script."
fi
docker compose version >/dev/null 2>&1 || fail "Falta 'docker compose'. En Rancher Desktop viene incluido: revisa que el motor sea dockerd (moby)."
ok "Docker funcionando"

step "2. PostgreSQL"
command -v psql >/dev/null || fail "No encuentro psql. Instala Postgres (brew install postgresql@17) o añade su bin al PATH."
pg_isready -h localhost -q || fail "Postgres no responde en localhost. Arráncalo (brew services start postgresql@17) y vuelve a ejecutar el script."
ok "Postgres responde en localhost"

step "3. Configuración (.env)"
if [[ -f .env ]]; then
  ok ".env ya existe: lo dejo como está"
else
  read -rp "  Usuario de Postgres [$USER]: " db_user
  db_user=${db_user:-$USER}
  read -rsp "  Contraseña (vacía si no tiene): " db_pass; echo
  read -rp "  Nombre de la BD [atlas]: " db_name
  db_name=${db_name:-atlas}
  sed -e "s|^DB_USERNAME=.*|DB_USERNAME=$db_user|" \
      -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$db_pass|" \
      -e "s|^DB_NAME=.*|DB_NAME=$db_name|" \
      .env.example > .env
  chmod 600 .env
  ok ".env creado"
fi
set -a; source .env; set +a
DB_PORT=${DB_PORT:-5432}
ATLAS_PORT=${ATLAS_PORT:-4280}
export PGPASSWORD="${DB_PASSWORD:-}"
PSQL=(psql -h localhost -p "$DB_PORT" -U "$DB_USERNAME" -X -At)

step "4. Base de datos"
"${PSQL[@]}" -d postgres -c 'select 1' >/dev/null 2>&1 \
  || fail "No puedo entrar en Postgres como '$DB_USERNAME'. Revisa usuario y contraseña en el .env."

if [[ "$("${PSQL[@]}" -d postgres -c "select 1 from pg_database where datname = '$DB_NAME'")" == 1 ]]; then
  ok "La BD '$DB_NAME' ya existe"
else
  createdb -h localhost -p "$DB_PORT" -U "$DB_USERNAME" "$DB_NAME" \
    || fail "No he podido crear la BD '$DB_NAME'. Créala a mano (p. ej. desde pgAdmin) y vuelve a ejecutar el script."
  ok "BD '$DB_NAME' creada (las tablas las crea Atlas al arrancar)"
fi

if [[ "$("${PSQL[@]}" -d postgres -c "select rolcreatedb or rolsuper from pg_roles where rolname = current_user")" == t ]]; then
  ok "'$DB_USERNAME' puede crear BD (necesario para los espacios)"
else
  warn "'$DB_USERNAME' no puede crear BD: los espacios nuevos fallarán. Arréglalo con:"
  warn "    psql -d postgres -c 'ALTER ROLE \"$DB_USERNAME\" CREATEDB'"
fi

pg_major=$("${PSQL[@]}" -d postgres -c 'show server_version_num')
pg_major=$((pg_major / 10000))
if (( pg_major > PG_DUMP_MAJOR )); then
  warn "Tu Postgres es la versión $pg_major y Atlas trae pg_dump $PG_DUMP_MAJOR:"
  warn "los backups y la exportación de espacios no funcionarán hasta actualizar atlas_back/Dockerfile."
else
  ok "Postgres $pg_major compatible con los backups"
fi

step "5. Arrancar Atlas"
mkdir -p "${BACKUP_DIR:-./backups}" "${BRAIN_DIR:-./cerebro}"
echo "  Construyendo las imágenes (la primera vez tarda unos minutos)…"
if ! docker compose up -d --build --wait; then
  echo; echo "  Últimas líneas del backend:"
  docker compose logs --tail 20 backend | sed 's/^/    /'
  fail "Atlas no ha arrancado. Si el log habla de conexión a la BD, el contenedor no llega al Postgres del Mac (host.docker.internal)."
fi
ok "Atlas en marcha"

step "6. App para el Launchpad y el Dock"
./mac/crear_app.sh

open "http://localhost:$ATLAS_PORT"
printf '\n\033[1mListo:\033[0m http://localhost:%s\n' "$ATLAS_PORT"
echo "A partir de ahora abre Atlas desde el Launchpad o Spotlight (arrástrala al Dock si quieres)."
echo "Al abrirla, si hay una versión nueva te pregunta si quieres actualizar."
