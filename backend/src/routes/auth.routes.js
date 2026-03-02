const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const { authRateLimiter, otpRateLimiter } = require('../middleware/rateLimiter');
const { body, validationResult } = require('express-validator');

const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });
    next();
};

// POST /api/auth/signup
router.post('/signup', authRateLimiter, [
    body('businessName').trim().notEmpty().withMessage('Business name required'),
    body('ownerName').trim().notEmpty().withMessage('Owner name required'),
    body('phone').matches(/^\d{10}$/).withMessage('Valid 10-digit phone required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('email').optional().isEmail().withMessage('Valid email required'),
    body('gstin').optional({ checkFalsy: true }).matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/).withMessage('Invalid GSTIN format'),
], validate, authController.signup);

// POST /api/auth/verify-otp
router.post('/verify-otp', otpRateLimiter, [
    body('phone').matches(/^\d{10}$/).withMessage('Valid phone required'),
    body('otp').matches(/^\d{6}$/).withMessage('Valid 6-digit OTP required'),
], validate, authController.verifyOtp);

// POST /api/auth/resend-otp
router.post('/resend-otp', otpRateLimiter, [
    body('phone').matches(/^\d{10}$/).withMessage('Valid phone required'),
], validate, authController.resendOtp);

// POST /api/auth/login
router.post('/login', authRateLimiter, [
    body('identifier').notEmpty().withMessage('Phone or email required'),
    body('password').notEmpty().withMessage('Password required'),
], validate, authController.login);

// POST /api/auth/refresh
router.post('/refresh', authController.refreshToken);

// POST /api/auth/logout
router.post('/logout', authController.logout);

// GET /api/auth/me
router.get('/me', verifyToken, authController.getMe);

module.exports = router;
