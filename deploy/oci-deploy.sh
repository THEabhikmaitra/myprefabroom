#!/usr/bin/env bash
set -euo pipefail

# Idempotent Oracle Cloud Infrastructure (OCI) production setup & deploy script
# Usage on OCI VM: bash deploy/oci-deploy.sh [app_dir]
APP_DIR="${1:-/var/www/myprefabroom}"
REPO_URL="https://github.com/THEabhikmaitra/myprefabroom.git"

echo "==> Deploying MyPrefabRoom to ${APP_DIR}"

if [ ! -d "${APP_DIR}/.git" ]; then
  sudo mkdir -p "${APP_DIR}"
  sudo chown -R "$USER":"$USER" "${APP_DIR}"
  git clone "${REPO_URL}" "${APP_DIR}"
fi

cd "${APP_DIR}"
git fetch origin main
git checkout main
git reset --hard origin/main

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "ERROR: Created .env from .env.example. Fill in NEXTAUTH_SECRET and Google OAuth keys, then re-run."
  exit 1
fi

npm ci --omit=optional
npx prisma db push
npm run build

if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe myprefabroom >/dev/null 2>&1; then
    pm2 restart myprefabroom --update-env
  else
    pm2 start npm --name myprefabroom -- start -- -p 3005
  fi
  pm2 save
else
  echo "PM2 not found. Install with: npm i -g pm2"
  exit 1
fi

echo "==> Live deploy complete on http://127.0.0.1:3005 (proxy Nginx :80/:443 -> :3005)"
