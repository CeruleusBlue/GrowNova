const express = require('express');
const router = express.Router();
const webhookController = require('../controllers/webhookController');

// GET /webhook — Meta verification challenge
router.get('/', webhookController.verifyWebhook);

// POST /webhook — Receive messages
router.post('/', webhookController.receiveMessage);

module.exports = router;
