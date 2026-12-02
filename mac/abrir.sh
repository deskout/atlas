#!/usr/bin/env bash
# Lo que hace Atlas.app al abrirla: arrancar Docker, arrancar Atlas y abrirlo en una ventana propia.
#   --comprobar  solo busca actualizaciones en GitHub y escribe sus títulos por la salida estándar
#                (la app compilada, mac/Atlas.swift, pregunta al usuario con lo que devuelve)
#   --ventana    no abre nada: arranca y escribe la URL por la salida estándar; la app la carga en su ventana
#   (nada)       la app sin compilar: comprueba actualizaciones (preguntando con un diálogo), arranca y
#                abre Atlas en el navegador en modo app. Con --actualizado, avisa de que se acaba de actualizar.
# Sin terminal: avisa con notificaciones y diálogos. Log: ~/Library/Logs/Atlas.log
set -uo pipefail
cd "$(dirname "$0")/.."

MODE="${1:-}"
LOG="$HOME/Library/Logs/Atlas.log"
exec 3>&1 >>"$LOG" 2>&1
echo; echo "=== $(date '+%F %T') abrir.sh $MODE ==="

source mac/comun.sh

die() {
  echo "ERROR: $1"
  alert_error "Atlas no ha podido arrancar" "$1"
  exit 1
}

if updating; then
  # Abierta a mano a mitad de una actualización: ya se abrirá sola al terminar
  [[ "$MODE" == "--comprobar" ]] && exit 0
  notify "Atlas se está actualizando: se abrirá solo al terminar."
  exit 1
fi

if [[ "$MODE" == "--comprobar" ]]; then
  pending_updates >&3
  exit 0
fi

# App sin compilar: lo que en la compilada hacen los diálogos de Atlas.swift
if [[ "$MODE" == "--actualizado" ]]; then
  osascript -e 'tell me to activate' -e 'display alert "Atlas actualizado" message "Ya tienes la última versión."' >/dev/null &
elif [[ -z "$MODE" ]]; then
  changes=$(pending_updates)
  if [[ -n "$changes" ]]; then
    r=$(osascript - "$changes" <<'EOF' 2>/dev/null
on run argv
  tell me to activate
  display alert "Hay una actualización de Atlas" message (item 1 of argv) & return & return & "Atlas se cerrará, se actualizará y se volverá a abrir. Puede tardar unos minutos." buttons {"Ahora no", "Actualizar"} default button "Actualizar"
  return button returned of result
end run
EOF
)
    if [[ "$r" == "Actualizar" ]]; then
      nohup /bin/bash mac/actualizar_app.sh >/dev/null 2>&1 &
      exit 0
    fi
  fi
fi

[[ -f .env ]] || die "Falta la configuración (.env). Ejecuta ./instalar.sh una vez desde la terminal."
set -a; source .env; set +a
URL="http://localhost:${ATLAS_PORT:-4280}"

# 1. Docker
ensure_docker || die "$DOCKER_ERROR"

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
