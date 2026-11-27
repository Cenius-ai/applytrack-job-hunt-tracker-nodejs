'use strict';

const { isStage, isInterviewKind, STAGES } = require('./constants');
const { parseIsoDate } = require('./format');

const MAX_TEXT = 160;

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Deliberately permissive: accepts anything a real mail provider would. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Only http(s) URLs are ever rendered as links; anything else is shown as text. */
function safeHttpUrl(value) {
  const candidate = text(value);
  if (!candidate) return '';
  return /^https?:\/\//i.test(candidate) ? candidate : '';
}

function validateApplication(body) {
  const values = {
    role: text(body.role),
    company: text(body.company),
    location: text(body.location),
    jobUrl: text(body.job_url),
    appliedDate: text(body.applied_date),
    stage: text(body.stage) || STAGES[0],
    interviewDate: text(body.interview_date),
    interviewKind: text(body.interview_kind),
  };
  const errors = {};

  if (!values.role) {
    errors.role = 'Role is required.';
  } else if (values.role.length > MAX_TEXT) {
    errors.role = `Keep the role under ${MAX_TEXT} characters.`;
  }

  if (!values.company) {
    errors.company = 'Company is required.';
  } else if (values.company.length > MAX_TEXT) {
    errors.company = `Keep the company under ${MAX_TEXT} characters.`;
  }

  if (values.location.length > MAX_TEXT) {
    errors.location = `Keep the location under ${MAX_TEXT} characters.`;
  }

  if (values.jobUrl.length > 500) {
    errors.jobUrl = 'That job link is too long.';
  }

  if (!values.appliedDate) {
    errors.appliedDate = 'Applied date is required.';
  } else if (!parseIsoDate(values.appliedDate)) {
    errors.appliedDate = 'Use a real date in YYYY-MM-DD format.';
  }

  if (!isStage(values.stage)) {
    errors.stage = 'Pick one of the five stages.';
  }

  if (values.interviewDate && !parseIsoDate(values.interviewDate)) {
    errors.interviewDate = 'Use a real date in YYYY-MM-DD format.';
  }

  if (values.interviewKind && !isInterviewKind(values.interviewKind)) {
    errors.interviewKind = 'Pick a valid interview kind.';
  }

  if (values.interviewKind && !values.interviewDate) {
    errors.interviewDate = 'Add the interview date before picking a kind.';
  }

  if (!values.interviewDate) {
    values.interviewKind = '';
  }

  return { values, errors };
}

function validateStage(body) {
  const stage = text(body.stage);
  return isStage(stage) ? { stage, error: null } : { stage: null, error: 'Unknown stage.' };
}

function validateContact(body) {
  const values = {
    name: text(body.name),
    role: text(body.role),
    email: text(body.email),
    linkedinUrl: text(body.linkedin_url),
  };
  const errors = {};

  if (!values.name) {
    errors.name = 'Name is required.';
  } else if (values.name.length > MAX_TEXT) {
    errors.name = `Keep the name under ${MAX_TEXT} characters.`;
  }

  if (values.role.length > MAX_TEXT) {
    errors.role = `Keep the role under ${MAX_TEXT} characters.`;
  }

  if (values.email && !EMAIL.test(values.email)) {
    errors.email = 'That does not look like an email address.';
  }

  if (values.linkedinUrl && values.linkedinUrl.length > 500) {
    errors.linkedinUrl = 'That profile link is too long.';
  }

  return { values, errors };
}

function validateLogin(body) {
  const values = { identifier: text(body.email), password: typeof body.password === 'string' ? body.password : '' };
  const errors = {};
  if (!values.identifier) errors.identifier = 'Email is required.';
  if (!values.password) errors.password = 'Password is required.';
  return { values, errors };
}

module.exports = {
  validateApplication,
  validateStage,
  validateContact,
  validateLogin,
  safeHttpUrl,
};
