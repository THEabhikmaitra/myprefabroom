#!/usr/bin/env bash
set -euo pipefail

# OCI A1.Flex (ARM64) deployment script for MyPrefabRoom (/opt/portadesign)
# Matches ZELMUx atomic bundle pattern while preserving .env & /opt/portadesign-uploads
APP_DIR="/opt/portadesign"
UPLOADS_DIR="/opt/portadesign-uploads"
TARBALL="${1:-/tmp/portadesign-dist.tar.gz}"

if [ ! -f "${APP_DIR}/.env" ]; then
  echo "ERROR: ${APP_DIR}/.env missing. Create it from .env.example before running deploy.sh"
  exit 1
fi

set -a
source "${APP_DIR}/.env"
set +a

PORT="${PORT:-3011}"

mkdir -p "${APP_DIR}" "${UPLOADS_DIR}/previews" "${UPLOADS_DIR}/catalog"

if [ ! -f "${TARBALL}" ]; then
  echo "Missing bundle tarball: ${TARBALL}"
  exit 1
fi

cd "${APP_DIR}"

# Unlink existing uploads symlink before extracting so tar does not fail on re-deploys
if [ -L "${APP_DIR}/public/uploads" ]; then
  rm -f "${APP_DIR}/public/uploads"
fi

# Clear stale Next.js build & ISR caches before unpacking fresh release bundle
rm -rf "${APP_DIR}/.next"

# Extract release bundle without clobbering .env or live uploads
tar -xzf "${TARBALL}" -C "${APP_DIR}"
rm -f "${TARBALL}"

# Preserve seed previews on first deploy, then symlink public/uploads -> /opt/portadesign-uploads
if [ -d "${APP_DIR}/public/uploads" ] && [ ! -L "${APP_DIR}/public/uploads" ]; then
  cp -rn "${APP_DIR}/public/uploads/." "${UPLOADS_DIR}/" || true
  rm -rf "${APP_DIR}/public/uploads"
fi
ln -sfn "${UPLOADS_DIR}" "${APP_DIR}/public/uploads"

npm ci --omit=dev --legacy-peer-deps --no-audit --no-fund
npx prisma db push
if [ -f "${APP_DIR}/prisma/bootstrap.mjs" ]; then
  node "${APP_DIR}/prisma/bootstrap.mjs"
fi

if pm2 describe portadesign >/dev/null 2>&1; then
  pm2 reload portadesign --update-env
else
  pm2 start ./node_modules/.bin/next --name portadesign -- start -p "${PORT}"
fi
pm2 save

echo "==> portadesign live on http://127.0.0.1:${PORT}"
