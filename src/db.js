'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const PROJECT_ROOT = path.join(__dirname, '..');
const DEFAULT_DB_FILE = path.join('db', 'data.sqlite');

let database = null;
let openPath = null;

/**
 * Resolve the SQLite file. Relative paths are anchored at the project root so
 * the server behaves the same no matter which directory it is started from.
 */
function resolveDatabasePath() {
  const configured = process.env.DB_PATH || DEFAULT_DB_FILE;
  return path.isAbsolute(configured) ? configured : path.join(PROJECT_ROOT, configured);
}

function open() {
  const file = resolveDatabasePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  openPath = file;
  return db;
}

/** Lazily open the database so DB_PATH can be set before first use (tests). */
function getDb() {
  if (!database) {
    database = open();
  }
  return database;
}

function closeDb() {
  if (database) {
    database.close();
    database = null;
    openPath = null;
  }
}

function getDatabasePath() {
  return openPath || resolveDatabasePath();
}

module.exports = { getDb, closeDb, getDatabasePath, PROJECT_ROOT };
