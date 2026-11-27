'use strict';

/** The five fixed pipeline stages, in board order. */
const STAGES = ['applied', 'screening', 'interview', 'offer', 'rejected'];

const STAGE_LABELS = {
  applied: 'Applied',
  screening: 'Screening',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

/** The interview formats a single scheduled interview can take. */
const INTERVIEW_KINDS = ['phone', 'technical', 'onsite', 'final'];

const INTERVIEW_KIND_LABELS = {
  phone: 'Phone screen',
  technical: 'Technical',
  onsite: 'Onsite',
  final: 'Final',
};

const DEMO_ACCOUNT = {
  email: 'cenius@cenius.ai',
  username: 'cenius',
  password: 'cenius',
};

function isStage(value) {
  return STAGES.includes(value);
}

function isInterviewKind(value) {
  return INTERVIEW_KINDS.includes(value);
}

function stageLabel(stage) {
  return STAGE_LABELS[stage] || stage;
}

function interviewKindLabel(kind) {
  return INTERVIEW_KIND_LABELS[kind] || kind;
}

module.exports = {
  STAGES,
  STAGE_LABELS,
  INTERVIEW_KINDS,
  INTERVIEW_KIND_LABELS,
  DEMO_ACCOUNT,
  isStage,
  isInterviewKind,
  stageLabel,
  interviewKindLabel,
};
