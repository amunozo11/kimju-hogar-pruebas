#!/usr/bin/env bash
# Instalador de un solo comando - Kimju Hogar · Pruebas automatizadas (macOS / Linux)
#
#   curl -fsSL https://raw.githubusercontent.com/amunozo11/kimju-hogar-pruebas/main/instalar.sh | bash
#
# Variables opcionales:
#   KIMJU_DESTINO=~/kimju   carpeta de destino (por defecto ~/kimju-hogar-pruebas)
#   KIMJU_MODO=rapido|completo|ninguno   (por defecto completo)
set -euo pipefail

REPO="https://github.com/amunozo11/kimju-hogar-pruebas.git"
DESTINO="${KIMJU_DESTINO:-$HOME/kimju-hogar-pruebas}"
MODO="${KIMJU_MODO:-completo}"
INICIO=$(date +%s)

paso() { printf '\n\033[35m>> %s\033[0m\n' "$1"; }
listo() { printf '   \033[32mOK\033[0m %s\n' "$1"; }

paso "1/5 Requisitos (Git y Node.js >= 20)"
command -v git >/dev/null || { echo "Falta Git. macOS: xcode-select --install · Ubuntu: sudo apt install -y git"; exit 1; }
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  echo "Falta Node.js 20 o superior. macOS: brew install node@22 · Ubuntu: https://github.com/nodesource/distributions"
  exit 1
fi
listo "$(git --version) / Node $(node --version)"

paso "2/5 Codigo en $DESTINO"
if [ -d "$DESTINO/.git" ]; then git -C "$DESTINO" pull --ff-only; else git clone "$REPO" "$DESTINO"; fi
cd "$DESTINO"

paso "3/5 Dependencias (raiz, backend y frontend en paralelo)"
export npm_config_fund=false npm_config_audit=false
pids=()
for d in . backend frontend; do (cd "$d" && npm ci --prefer-offline --silent) & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
listo "npm ci en raiz, backend y frontend"

paso "4/5 Chromium de Playwright y MongoDB en memoria"
if [ "$(uname)" = "Linux" ]; then npx playwright install --with-deps chromium; else npx playwright install chromium; fi
node -e "require('mongodb-memory-server').MongoMemoryServer.create().then(m=>m.stop())"
listo "Instalacion terminada en $(( $(date +%s) - INICIO )) s"

if [ "$MODO" = "ninguno" ]; then
  echo "Para correr todo:  cd \"$DESTINO\" && npm run test:todo -- --abrir"
  exit 0
fi
paso "5/5 Corriendo todas las pruebas (modo $MODO)"
EXTRA=""; [ "$MODO" = "rapido" ] && EXTRA="--rapido"
node scripts/ejecutar-todo.js $EXTRA --abrir
echo "Tiempo total: $(( $(date +%s) - INICIO )) s"
