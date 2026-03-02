const express = require('express');
const router = express.Router();
const businessController = require('../controllers/businessController');
const { verifyToken, authorizeRole } = require('../middleware/authMiddleware');

router.use(verifyToken);

router.get('/profile', businessController.getProfile);
router.put('/profile', authorizeRole('admin'), businessController.updateProfile);
router.post('/verify-gstin', businessController.verifyGSTIN);
router.get('/dashboard', businessController.getDashboardStats);
router.get('/gst-snapshot', authorizeRole('admin', 'staff'), businessController.getGSTSnapshot);

module.exports = router;
