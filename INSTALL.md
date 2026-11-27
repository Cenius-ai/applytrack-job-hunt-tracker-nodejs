# Installing Applytrack

Applytrack is a single Node.js process with an embedded SQLite database. There
is no database server, no message broker, no external API and no build step.

## Prerequisites (installed by you, not by the installer)

| Requirement | Version | Notes |
| --- | --- | --- |
| Node.js | 20 or newer (built and tested on 22) | `node --version` |
| npm | ships with Node | `npm --version` |
| A C toolchain | only if a prebuilt `better-sqlite3` binary is unavailable for your platform | `python3`, `make`, `g++`; on Debian/Ubuntu `libsqlite3-dev` is **not** needed because the SQLite source is bundled |

Nothing else is required. There is no Docker image and no CI pipeline (both are
listed as out of scope in the README).

## Install

```bash
# 1. dependencies, schema and demo data — then the script exits
sh install.sh

# 2. run the app
npm run dev
```

`install.sh` runs `npm install` (the manifest and the lockfile are both at the
project root, so the package manager is **npm** — do not use yarn/pnpm against
this repo), writes a `.env` with a freshly generated `SESSION_SECRET` if one does
not exist, and seeds the demo data. It never starts the server.

If you prefer to do the steps by hand:

```bash
# 1. dependencies
npm install

# 2. (optional) configuration — the app boots with no .env at all
cp .env.example .env
# then set SESSION_SECRET to something random, e.g.
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

# 3. schema + demo data (idempotent: skips entirely if data already exists)
npm run seed

# 4. run in development
npm run dev
```

Then open <http://localhost:3000> and sign in with `cenius@cenius.ai` /
`cenius`.

The SQLite file and its tables/indexes are created automatically on first boot,
so step 3 is only about data, not schema.

## Configuration

All settings are optional; every one has a working default in code.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `HOST` | `0.0.0.0` | Bind address (keep `0.0.0.0` so it is reachable in a container) |
| `SESSION_SECRET` | in-code dev fallback | Session cookie signing key — set a real random value for any deployment |
| `DB_PATH` | `db/data.sqlite` | SQLite file, relative to the project root |

## Production notes

- Run `npm start` (or `npm run dev`) behind a reverse proxy that terminates TLS.
  The session cookie is `httpOnly` + `sameSite=lax` and not `secure`, so it also
  works when the app itself is spoken to over plain HTTP.
- Back up `db/data.sqlite` (plus the `-wal` file if the process is running) —
  that file is the entire database.
- The session store is Express's in-memory store: sessions do not survive a
  restart. That is fine for a single-user self-host and is listed as a known
  limitation.
- Delete the demo user before real use — see the README's "Demo accounts" note.
