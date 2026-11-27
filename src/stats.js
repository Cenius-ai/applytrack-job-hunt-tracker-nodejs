'use strict';

const { STAGES, stageLabel } = require('./constants');
const { percent } = require('./format');

/**
 * Response-rate numbers computed from the rows on every request, so they can
 * never drift from what the board shows.
 */
function computeStats(db, userId) {
  const totals = db
    .prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN responded_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS responded,
              COALESCE(SUM(CASE WHEN interview_date IS NOT NULL THEN 1 ELSE 0 END), 0) AS interviews
         FROM applications
        WHERE user_id = ?`,
    )
    .get(userId);

  const stageCounts = db
    .prepare('SELECT stage, COUNT(*) AS count FROM applications WHERE user_id = ? GROUP BY stage')
    .all(userId);
  const countByStage = new Map(stageCounts.map((row) => [row.stage, row.count]));

  const maxStageCount = Math.max(1, ...STAGES.map((stage) => countByStage.get(stage) || 0));
  const stages = STAGES.map((stage) => {
    const count = countByStage.get(stage) || 0;
    return {
      stage,
      label: stageLabel(stage),
      count,
      share: percent(count, totals.total),
      barWidth: Math.round((count / maxStageCount) * 100),
    };
  });

  const companies = db
    .prepare(
      `SELECT c.id, c.name,
              COUNT(a.id) AS applications,
              COALESCE(SUM(CASE WHEN a.responded_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS responded
         FROM companies c
         JOIN applications a ON a.company_id = c.id AND a.user_id = ?
        GROUP BY c.id
        ORDER BY applications DESC, c.name COLLATE NOCASE ASC`,
    )
    .all(userId)
    .map((row) => ({ ...row, rate: percent(row.responded, row.applications) }));

  return {
    total: totals.total,
    responded: totals.responded,
    interviews: totals.interviews,
    responseRate: percent(totals.responded, totals.total),
    stages,
    companies,
  };
}

module.exports = { computeStats };
