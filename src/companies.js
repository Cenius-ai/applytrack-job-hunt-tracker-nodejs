'use strict';

/**
 * Find or create the single canonical company row for an employer name.
 * Trimmed + case-insensitive so "Acme", "acme " and "ACME" all reuse one row
 * (and therefore one shared set of contacts).
 */
function findOrCreateCompany(db, rawName) {
  const name = String(rawName || '').trim();
  if (!name) throw new Error('findOrCreateCompany requires a name');

  const existing = db
    .prepare('SELECT id, name FROM companies WHERE name = ? COLLATE NOCASE LIMIT 1')
    .get(name);
  if (existing) return existing;

  const info = db.prepare('INSERT INTO companies (name) VALUES (?)').run(name);
  return { id: Number(info.lastInsertRowid), name };
}

function getCompany(db, id) {
  return db.prepare('SELECT id, name, created_at FROM companies WHERE id = ?').get(id);
}

function listApplicationsForCompany(db, userId, companyId) {
  return db
    .prepare(
      `SELECT id, role, stage, applied_date, interview_date, interview_kind, responded_at
         FROM applications
        WHERE user_id = ? AND company_id = ?
        ORDER BY applied_date DESC, id DESC`,
    )
    .all(userId, companyId);
}

function listContacts(db, companyId) {
  return db
    .prepare(
      `SELECT id, name, role, email, linkedin_url, created_at
         FROM contacts
        WHERE company_id = ?
        ORDER BY id DESC`,
    )
    .all(companyId);
}

function addContact(db, companyId, values) {
  const info = db
    .prepare(
      `INSERT INTO contacts (company_id, name, role, email, linkedin_url)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(companyId, values.name, values.role || null, values.email || null, values.linkedinUrl || null);
  return Number(info.lastInsertRowid);
}

function getContact(db, id) {
  return db.prepare('SELECT id, company_id, name FROM contacts WHERE id = ?').get(id);
}

function deleteContact(db, companyId, id) {
  return db.prepare('DELETE FROM contacts WHERE id = ? AND company_id = ?').run(id, companyId).changes;
}

module.exports = {
  findOrCreateCompany,
  getCompany,
  listApplicationsForCompany,
  listContacts,
  addContact,
  getContact,
  deleteContact,
};
