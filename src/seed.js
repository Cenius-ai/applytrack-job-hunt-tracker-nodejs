'use strict';

const { hashPassword } = require('./auth');
const { findOrCreateCompany } = require('./companies');
const { DEMO_ACCOUNT } = require('./constants');
const { buildSeedData } = require('./seed-data');

/**
 * One all-or-nothing emptiness guard shared by boot auto-seed and
 * `npm run seed`: if any user row OR any application row exists, the demo data
 * is never inserted — so a self-hoster who deleted the demo user but kept real
 * applications never gets demo rows re-inserted on restart.
 */
function isDatabaseEmpty(db) {
  const users = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const applications = db.prepare('SELECT COUNT(*) AS count FROM applications').get().count;
  return users === 0 && applications === 0;
}

function seed(db) {
  if (!isDatabaseEmpty(db)) {
    return { skipped: true };
  }

  const demo = buildSeedData();

  const run = db.transaction(() => {
    db.prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)').run(
      DEMO_ACCOUNT.email,
      DEMO_ACCOUNT.username,
      hashPassword(DEMO_ACCOUNT.password),
    );
    const userId = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_ACCOUNT.email).id;

    const companyIds = new Map();
    for (const name of demo.companies) {
      companyIds.set(name, findOrCreateCompany(db, name).id);
    }

    const insertApplication = db.prepare(
      `INSERT INTO applications
         (user_id, company_id, role, location, job_url, applied_date, stage,
          interview_date, interview_kind, responded_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const application of demo.applications) {
      const companyId = companyIds.get(application.company);
      if (!companyId) throw new Error(`seed: unknown company ${application.company}`);
      const now = new Date().toISOString();
      insertApplication.run(
        userId,
        companyId,
        application.role,
        application.location || null,
        application.jobUrl || null,
        application.appliedDate,
        application.stage,
        application.interviewDate || null,
        application.interviewDate ? application.interviewKind || null : null,
        application.respondedAt || null,
        now,
        now,
      );
    }

    const insertContact = db.prepare(
      'INSERT INTO contacts (company_id, name, role, email, linkedin_url) VALUES (?, ?, ?, ?, ?)',
    );
    for (const contact of demo.contacts) {
      const companyId = companyIds.get(contact.company);
      if (!companyId) throw new Error(`seed: unknown company ${contact.company}`);
      insertContact.run(
        companyId,
        contact.name,
        contact.role || null,
        contact.email || null,
        contact.linkedinUrl || null,
      );
    }

    return {
      skipped: false,
      userId,
      companies: demo.companies.length,
      applications: demo.applications.length,
      contacts: demo.contacts.length,
    };
  });

  return run();
}

module.exports = { seed, isDatabaseEmpty };
