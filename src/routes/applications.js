'use strict';

const express = require('express');

const { getDb } = require('../db');
const {
  getApplication,
  createApplication,
  updateApplication,
  moveStage,
  deleteApplication,
} = require('../applications');
const { renderBoard } = require('../render-board');
const { listContacts } = require('../companies');
const { validateApplication, validateStage } = require('../validate');
const { INTERVIEW_KINDS } = require('../constants');

const router = express.Router();

function parseId(value) {
  const id = Number.parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function formValuesFromApplication(application) {
  return {
    role: application.role,
    company: application.company_name,
    location: application.location || '',
    jobUrl: application.job_url || '',
    appliedDate: application.applied_date,
    stage: application.stage,
    interviewDate: application.interview_date || '',
    interviewKind: application.interview_kind || '',
  };
}

function renderDetail(req, res, application, { status = 200, formValues, formErrors = {}, formError = null } = {}) {
  const db = getDb();
  return res.status(status).render('application-detail', {
    title: application.role,
    application,
    contacts: listContacts(db, application.company_id),
    interviewKinds: INTERVIEW_KINDS,
    formValues: formValues || formValuesFromApplication(application),
    formErrors,
    formError,
  });
}

function renderNotFound(req, res) {
  return res.status(404).render('error', {
    title: 'Application not found',
    status: 404,
    heading: 'Application not found',
    message: 'That application does not exist, or it is not yours. Head back to the board to keep tracking.',
  });
}

router.post('/applications', (req, res) => {
  const { values, errors } = validateApplication(req.body);

  if (Object.keys(errors).length > 0) {
    return renderBoard(req, res, {
      status: 400,
      formValues: values,
      formErrors: errors,
      formError: 'Check the highlighted fields and try again.',
    });
  }

  const id = createApplication(getDb(), req.session.userId, values);
  req.session.flash = { kind: 'success', message: `Added ${values.role} at ${values.company.trim()}.` };
  return res.redirect(302, `/applications/${id}`);
});

router.get('/applications/:id', (req, res) => {
  const id = parseId(req.params.id);
  const application = id ? getApplication(getDb(), req.session.userId, id) : null;
  if (!application) return renderNotFound(req, res);
  return renderDetail(req, res, application);
});

router.post('/applications/:id', (req, res) => {
  const id = parseId(req.params.id);
  const db = getDb();
  const application = id ? getApplication(db, req.session.userId, id) : null;
  if (!application) return renderNotFound(req, res);

  const { values, errors } = validateApplication(req.body);
  if (Object.keys(errors).length > 0) {
    return renderDetail(req, res, application, {
      status: 400,
      formValues: values,
      formErrors: errors,
      formError: 'Check the highlighted fields and try again.',
    });
  }

  const updated = updateApplication(db, req.session.userId, id, values);
  if (!updated) return renderNotFound(req, res);
  req.session.flash = { kind: 'success', message: 'Application saved.' };
  return res.redirect(302, `/applications/${id}`);
});

/** Plain-form fallback for the board's per-card stage select (no JS needed). */
router.post('/applications/:id/stage', (req, res) => {
  const id = parseId(req.params.id);
  const { stage, error } = validateStage(req.body);
  if (!id || error) {
    req.session.flash = { kind: 'error', message: error || 'That application does not exist.' };
    return res.redirect(302, '/');
  }
  const updated = moveStage(getDb(), req.session.userId, id, stage);
  if (!updated) {
    req.session.flash = { kind: 'error', message: 'That application does not exist.' };
    return res.redirect(302, '/');
  }
  req.session.flash = { kind: 'success', message: `Moved to ${stage}.` };
  return res.redirect(302, '/');
});

router.post('/applications/:id/delete', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return renderNotFound(req, res);
  const removed = deleteApplication(getDb(), req.session.userId, id);
  if (!removed) return renderNotFound(req, res);
  req.session.flash = { kind: 'success', message: 'Application deleted.' };
  return res.redirect(302, '/');
});

module.exports = router;
