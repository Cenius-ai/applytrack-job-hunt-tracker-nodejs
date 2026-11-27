'use strict';

// Applytrack — HTTP entrypoint. Creates the SQLite schema, seeds the demo data
// when the database is empty, then listens on 0.0.0.0:$PORT.
require('dotenv').config();

const { createApp } = require('./src/app');
const { getDb, getDatabasePath } = require('./src/db');
const { seed } = require('./src/seed');

const PORT = Number.parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

function main() {
  const db = getDb();
  const result = seed(db);
  if (result.skipped) {
    console.log(`database ready at ${getDatabasePath()} (existing data kept)`);
  } else {
    console.log(
      `seeded ${getDatabasePath()}: ${result.applications} applications, ` +
        `${result.companies} companies, ${result.contacts} contacts`,
    );
  }

  const app = createApp();
  const server = app.listen(PORT, HOST, () => {
    console.log(`listening on http://${HOST}:${PORT} — demo login cenius@cenius.ai / cenius`);
  });

  const shutdown = (signal) => {
    console.log(`\n${signal} received, closing server`);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

try {
  main();
} catch (error) {
  console.error('applytrack failed to start:', error && error.stack ? error.stack : error);
  process.exit(1);
}
