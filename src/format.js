'use strict';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parse a strict `YYYY-MM-DD` string into a UTC Date, or null. */
function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** `2025-03-04` -> `4 Mar 2025`. Unknown values render as an em dash. */
function formatDate(value) {
  const date = parseIsoDate(value);
  if (date) return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  if (typeof value === 'string' && value.length >= 10) {
    const fallback = parseIsoDate(value.slice(0, 10));
    if (fallback) {
      return `${fallback.getUTCDate()} ${MONTHS[fallback.getUTCMonth()]} ${fallback.getUTCFullYear()}`;
    }
  }
  return '—';
}

/** Today in the local timezone, as `YYYY-MM-DD` (used for form defaults). */
function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** `n` days from today, as `YYYY-MM-DD`. Negative values look backwards. */
function isoOffset(days) {
  const now = new Date();
  now.setDate(now.getDate() + days);
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Whole percentage, never NaN. */
function percent(part, whole) {
  if (!whole || whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

module.exports = { parseIsoDate, formatDate, todayIso, isoOffset, percent };
