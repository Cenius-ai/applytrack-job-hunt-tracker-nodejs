'use strict';

const { STAGES } = require('./constants');
const { findOrCreateCompany } = require('./companies');

const APPLICATION_SELECT = `
  SELECT a.id, a.user_id, a.company_id, a.role, a.location, a.job_url, a.applied_date,
         a.stage, a.interview_date, a.interview_kind, a.responded_at,
         a.created_at, a.updated_at, c.name AS company_name
    FROM applications a
    JOIN companies c ON c.id = a.company_id
`;

/** One query for the whole board; grouped into the five fixed columns. */
function listBoard(db, userId) {
  const rows = db
    .prepare(`${APPLICATION_SELECT} WHERE a.user_id = ? ORDER BY a.applied_date DESC, a.id DESC`)
    .all(userId);

  const columns = STAGES.map((stage) => ({ stage, applications: [] }));
  const byStage = new Map(columns.map((column) => [column.stage, column]));
  for (const row of rows) {
    const column = byStage.get(row.stage);
    if (column) column.applications.push(row);
  }
  return { columns, total: rows.length };
}

function getApplication(db, userId, id) {
  return db.prepare(`${APPLICATION_SELECT} WHERE a.id = ? AND a.user_id = ?`).get(id, userId);
}

/** Stamp the first departure from "applied" once; never overwrite it. */
function nextRespondedAt(current, nextStage, now) {
  if (current.responded_at) return current.responded_at;
  return nextStage === 'applied' ? null : now;
}

function createApplication(db, userId, values) {
  const company = findOrCreateCompany(db, values.company);
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO applications
         (user_id, company_id, role, location, job_url, applied_date, stage,
          interview_date, interview_kind, responded_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      userId,
      company.id,
      values.role,
      values.location || null,
      values.jobUrl || null,
      values.appliedDate,
      values.stage,
      values.interviewDate || null,
      values.interviewDate ? values.interviewKind || null : null,
      values.stage === 'applied' ? null : now,
      now,
    );
  return Number(info.lastInsertRowid);
}

function updateApplication(db, userId, id, values) {
  const current = getApplication(db, userId, id);
  if (!current) return null;
  const company = findOrCreateCompany(db, values.company);
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE applications
        SET role = ?, company_id = ?, location = ?, job_url = ?, applied_date = ?,
            stage = ?, interview_date = ?, interview_kind = ?, responded_at = ?,
            updated_at = ?
      WHERE id = ? AND user_id = ?`,
  ).run(
    values.role,
    company.id,
    values.location || null,
    values.jobUrl || null,
    values.appliedDate,
    values.stage,
    values.interviewDate || null,
    values.interviewDate ? values.interviewKind || null : null,
    nextRespondedAt(current, values.stage, now),
    now,
    id,
    userId,
  );
  return getApplication(db, userId, id);
}

function moveStage(db, userId, id, stage) {
  const current = getApplication(db, userId, id);
  if (!current) return null;
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE applications SET stage = ?, responded_at = ?, updated_at = ? WHERE id = ? AND user_id = ?',
  ).run(stage, nextRespondedAt(current, stage, now), now, id, userId);
  return getApplication(db, userId, id);
}

function deleteApplication(db, userId, id) {
  return db.prepare('DELETE FROM applications WHERE id = ? AND user_id = ?').run(id, userId).changes;
}

module.exports = {
  listBoard,
  getApplication,
  createApplication,
  updateApplication,
  moveStage,
  deleteApplication,
};
