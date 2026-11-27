'use strict';

const express = require('express');

const { getDb } = require('../db');
const { moveStage } = require('../applications');
const { validateStage } = require('../validate');

const router = express.Router();

function parseId(value) {
  const id = Number.parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** JSON stage move used by the board's per-card select. */
router.post('/api/applications/:id/stage', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'application not found' });

  const { stage, error } = validateStage(req.body || {});
  if (error) return res.status(400).json({ error });

  const updated = moveStage(getDb(), req.session.userId, id, stage);
  if (!updated) return res.status(404).json({ error: 'application not found' });

  return res.json({ id: updated.id, stage: updated.stage, responded_at: updated.responded_at });
});

module.exports = router;
