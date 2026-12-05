#!/usr/bin/env bash
set -euo pipefail

# OCI A1.Flex (ARM64) deployment script for MyPrefabRoom (/opt/portadesign)
# Matches ZELMUx atomic bundle pattern while preserving .env & /opt/portadesign-uploads
APP_DIR="/opt/portadesign"
UPLOADS_DIR="/opt/portadesign-uploads"
PRIVATE_DOCS_DIR="/opt/portadesign-private-docs"
TARBALL="${1:-/tmp/portadesign-dist.tar.gz}"

if [ ! -f "${APP_DIR}/.env" ]; then
  echo "ERROR: ${APP_DIR}/.env missing. Create it from .env.example before running deploy.sh"
  exit 1
fi

set -a
source "${APP_DIR}/.env"
set +a

PORT="${PORT:-3011}"

if [ ! -d "${PRIVATE_DOCS_DIR}" ] || [ ! -w "${PRIVATE_DOCS_DIR}" ]; then
  if command -v sudo >/dev/null 2>&1 && sudo -n true >/dev/null 2>&1; then
    sudo mkdir -p "${PRIVATE_DOCS_DIR}"
    sudo chown -R "$(id -un):$(id -gn)" "${PRIVATE_DOCS_DIR}"
  else
    PRIVATE_DOCS_DIR="${HOME}/portadesign-private-docs"
  fi
fi

mkdir -p "${APP_DIR}" "${UPLOADS_DIR}/previews" "${UPLOADS_DIR}/catalog" "${PRIVATE_DOCS_DIR}/kyc" "${PRIVATE_DOCS_DIR}/orders"

if [ ! -f "${TARBALL}" ]; then
  echo "Missing bundle tarball: ${TARBALL}"
  exit 1
fi

cd "${APP_DIR}"

# Unlink existing uploads & private-docs symlinks before extracting so tar does not fail on re-deploys
if [ -L "${APP_DIR}/public/uploads" ]; then
  rm -f "${APP_DIR}/public/uploads"
fi
if [ -L "${APP_DIR}/storage/private-docs" ]; then
  rm -f "${APP_DIR}/storage/private-docs"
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

# Persist private KYC & order documents outside release bundle
mkdir -p "${APP_DIR}/storage"
if [ -d "${APP_DIR}/storage/private-docs" ] && [ ! -L "${APP_DIR}/storage/private-docs" ]; then
  cp -rn "${APP_DIR}/storage/private-docs/." "${PRIVATE_DOCS_DIR}/" || true
  rm -rf "${APP_DIR}/storage/private-docs"
fi
ln -sfn "${PRIVATE_DOCS_DIR}" "${APP_DIR}/storage/private-docs"

npm ci --omit=dev --legacy-peer-deps --no-audit --no-fund
npx prisma db push
if [ -f "${APP_DIR}/prisma/bootstrap.mjs" ]; then
  node "${APP_DIR}/prisma/bootstrap.mjs"
fi

if pm2 describe portadesign >/dev/null 2>&1; then
  pm2 reload portadesign --update-env || pm2 restart portadesign --update-env
else
  pm2 start ./node_modules/.bin/next --name portadesign -- start -p "${PORT}"
fi
pm2 save

ready=0
for _ in $(seq 1 15); do
  if PORT="${PORT}" node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/robots.txt').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))" 2>/dev/null; then
    ready=1
    break
  fi
  sleep 1
done

if [ "${ready}" -ne 1 ]; then
  echo "ERROR: portadesign failed health check on http://127.0.0.1:${PORT}" >&2
  pm2 logs portadesign --lines 40 --nostream || true
  exit 1
fi

echo "==> portadesign live on http://127.0.0.1:${PORT}"
