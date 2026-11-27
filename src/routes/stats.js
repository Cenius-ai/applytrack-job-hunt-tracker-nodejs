'use strict';

const express = require('express');

const { getDb } = require('../db');
const { computeStats } = require('../stats');

const router = express.Router();

router.get('/stats', (req, res) => {
  const stats = computeStats(getDb(), req.session.userId);
  return res.render('stats', {
    title: 'Statistics',
    stats,
  });
});

module.exports = router;
