#!/usr/bin/env bash
# Crea ~/Applications/Atlas.app: compila mac/Atlas.swift (una ventana propia con Atlas dentro, que
# arranca todo con mac/abrir.sh de esta carpeta). Sin compilador de Swift (Command Line Tools), la app
# es solo un script que ejecuta abrir.sh y abre Atlas en el navegador en modo app.
# Si mueves la carpeta de Atlas, vuelve a ejecutarlo. ./actualizar.sh también lo hace.
set -euo pipefail
MAC_DIR="$(cd "$(dirname "$0")" && pwd)"
APP="$HOME/Applications/Atlas.app"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$MAC_DIR/Atlas.icns" "$APP/Contents/Resources/Atlas.icns"

chmod +x "$MAC_DIR/abrir.sh" "$MAC_DIR/actualizar_app.sh"

SWIFT_LOG="${TMPDIR:-/tmp/}atlas-swiftc.log"
if command -v swiftc >/dev/null && swiftc -O -parse-as-library -target "$(uname -m)-apple-macos12.0" \
  -o "$APP/Contents/MacOS/Atlas" "$MAC_DIR/Atlas.swift" 2>"$SWIFT_LOG"; then
  NATIVE=1
  # Ventana propia: icono de Atlas en el Dock mientras está abierta
  UI_ELEMENT="<false/>"
else
  NATIVE=0
  echo "  ! No he podido compilar la app (log: $SWIFT_LOG): abrirá Atlas en el navegador"
  cat > "$APP/Contents/MacOS/Atlas" <<EOF
#!/bin/bash
exec "$MAC_DIR/abrir.sh" "\$@"
EOF
  chmod +x "$APP/Contents/MacOS/Atlas"
  # Sin icono rebotando en el Dock mientras arranca: avisa con notificaciones
  UI_ELEMENT="<true/>"
fi

cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Atlas</string>
  <key>CFBundleDisplayName</key><string>Atlas</string>
  <key>CFBundleIdentifier</key><string>dev.deskout.atlas.launcher</string>
  <key>CFBundleExecutable</key><string>Atlas</string>
  <key>CFBundleIconFile</key><string>Atlas</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string>
  <key>NSPrincipalClass</key><string>NSApplication</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>LSUIElement</key>$UI_ELEMENT
  <key>AtlasAbrir</key><string>$MAC_DIR/abrir.sh</string>
</dict>
</plist>
EOF

# Firma local del paquete entero: la que pone el compilador no incluye el Info.plist (ni su identificador),
# y sin eso macOS puede no dejar que la app enseñe notificaciones
if [[ $NATIVE == 1 ]]; then
  codesign --force --sign - "$APP" 2>>"$SWIFT_LOG" \
    || echo "  ! No he podido firmar la app (log: $SWIFT_LOG): puede que no salgan las notificaciones"
fi

# Que el Finder, el Launchpad y Spotlight la vean ya con su icono
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP" 2>/dev/null || true
touch "$APP"
if [[ $NATIVE == 1 ]]; then
  echo "  ✓ App creada: $APP"
else
  echo "  ✓ App creada (abre Atlas en el navegador): $APP"
fi
