'use strict';

const crypto = require('node:crypto');

const SALT_BYTES = 16;
const KEY_LENGTH = 64;

/** Hash a password as `salt:hash` using scrypt with a per-user random salt. */
function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derived}`;
}

/** Constant-time verification of a password against a stored `salt:hash`. */
function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const separator = stored.indexOf(':');
  if (separator <= 0) return false;
  const salt = stored.slice(0, separator);
  const expected = Buffer.from(stored.slice(separator + 1), 'hex');
  if (expected.length !== KEY_LENGTH) return false;
  const actual = crypto.scryptSync(password, salt, KEY_LENGTH);
  return crypto.timingSafeEqual(expected, actual);
}

/** Look a user up by email address or by username (both case-insensitive). */
function findUserByIdentifier(db, identifier) {
  const value = String(identifier || '').trim().toLowerCase();
  if (!value) return null;
  return db
    .prepare(
      `SELECT id, email, username, password_hash
         FROM users
        WHERE lower(email) = ? OR lower(username) = ?
        LIMIT 1`,
    )
    .get(value, value);
}

function findUserById(db, id) {
  return db.prepare('SELECT id, email, username FROM users WHERE id = ?').get(id);
}

function createUser(db, { email, username, password }) {
  const info = db
    .prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)')
    .run(email, username, hashPassword(password));
  return findUserById(db, info.lastInsertRowid);
}

module.exports = {
  hashPassword,
  verifyPassword,
  findUserByIdentifier,
  findUserById,
  createUser,
};
