const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

router.get('/', (req, res) => {
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const readyState = mongoose.connection.readyState;

  res.status(200).json({
    status: 'ok',
    service: 'TrustVault API',
    database: dbStates[readyState] || 'unknown',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;

