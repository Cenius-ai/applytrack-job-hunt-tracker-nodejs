'use strict';

// `npm run seed` — seeds the demo dataset and exits. Never starts the HTTP server.
require('dotenv').config();

const { getDb, getDatabasePath } = require('../src/db');
const { seed } = require('../src/seed');

function main() {
  const db = getDb();
  const result = seed(db);

  if (result.skipped) {
    console.log('seed skipped: data already present');
    return;
  }
  console.log(`seeded ${getDatabasePath()}`);
  console.log(
    `  demo user: cenius@cenius.ai / cenius\n` +
      `  ${result.companies} companies, ${result.applications} applications, ${result.contacts} contacts`,
  );
}

try {
  main();
} catch (error) {
  console.error('seed failed:', error.message);
  process.exitCode = 1;
}
