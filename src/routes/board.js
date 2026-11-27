'use strict';

const express = require('express');

const router = express.Router();
const { renderBoard } = require('../render-board');

router.get('/', (req, res) => renderBoard(req, res));

module.exports = router;
