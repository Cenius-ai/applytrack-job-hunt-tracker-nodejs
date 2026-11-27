#!/usr/bin/env sh
# Applytrack installer: dependencies -> schema -> demo data. Then EXITS.
# POSIX sh (runs under `sh install.sh`); it never starts the HTTP server.
set -eu
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or newer is required. See INSTALL.md for prerequisites." >&2
  exit 1
fi

echo "==> installing dependencies"
# node version advisory (auto-added by cenius)
if command -v node >/dev/null 2>&1; then
  _REQ_NODE="$(node -p "(require('./package.json').engines||{}).node||''" 2>/dev/null || true)"
  [ -n "$_REQ_NODE" ] && echo "-> This app requires Node $_REQ_NODE (you have $(node -v)). If install fails with EBADENGINE, upgrade Node: https://nodejs.org"
fi
npm install --no-audit --no-fund

if [ ! -f .env ]; then
  echo "==> writing .env with a generated session secret"
  secret="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
  {
    echo "PORT=3000"
    echo "HOST=0.0.0.0"
    echo "SESSION_SECRET=${secret}"
    echo "DB_PATH=db/data.sqlite"
  } > .env
else
  echo "==> keeping the existing .env"
fi

echo "==> creating the schema and seeding demo data (idempotent)"
node scripts/seed.js

echo
echo "Setup complete."
echo "  Start:  npm run dev      (or: npm start)"
echo "  Open:   http://localhost:3000"
echo "  Login:  cenius@cenius.ai / cenius"
