'use strict';

const { getDb } = require('./db');
const { listBoard } = require('./applications');
const { todayIso } = require('./format');

const EMPTY_FORM = () => ({
  role: '',
  company: '',
  location: '',
  jobUrl: '',
  job_url: '',
  appliedDate: todayIso(),
  stage: 'applied',
  interviewDate: '',
  interviewKind: '',
});

/**
 * Render the stage board. Called both for a plain GET / and for a failed
 * create, which re-renders the same page at HTTP 400 with the typed values and
 * field-level messages still in place.
 */
function renderBoard(req, res, { status = 200, formValues, formErrors = {}, formError = null } = {}) {
  const db = getDb();
  const { columns, total } = listBoard(db, req.session.userId);

  return res.status(status).render('board', {
    title: 'Board',
    columns,
    total,
    formValues: { ...EMPTY_FORM(), ...(formValues || {}) },
    formErrors,
    formError,
    autoFocusNew: total === 0,
  });
}

module.exports = { renderBoard, EMPTY_FORM };
