#!/usr/bin/env bash
# Crea ~/Applications/Atlas.app, que ejecuta mac/abrir.sh de esta carpeta.
# Si mueves la carpeta de Atlas, vuelve a ejecutarlo.
set -euo pipefail
MAC_DIR="$(cd "$(dirname "$0")" && pwd)"
APP="$HOME/Applications/Atlas.app"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$MAC_DIR/Atlas.icns" "$APP/Contents/Resources/Atlas.icns"

cat > "$APP/Contents/MacOS/Atlas" <<EOF
#!/bin/bash
exec "$MAC_DIR/abrir.sh"
EOF
chmod +x "$APP/Contents/MacOS/Atlas" "$MAC_DIR/abrir.sh"

cat > "$APP/Contents/Info.plist" <<'EOF'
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
  <!-- Sin icono rebotando en el Dock mientras arranca: avisa con notificaciones -->
  <key>LSUIElement</key><true/>
</dict>
</plist>
EOF

# Que el Finder, el Launchpad y Spotlight la vean ya con su icono
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP" 2>/dev/null || true
touch "$APP"
echo "  ✓ App creada: $APP"
