const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const jwtService = require('../services/jwtService');
const otpService = require('../services/otpService');
const logger = require('../config/logger');

const BCRYPT_ROUNDS = 12;

// ─────────────────────────────────────────────
// POST /api/auth/signup
// ─────────────────────────────────────────────
async function signup(req, res, next) {
    try {
        const { businessName, ownerName, phone, email, gstin, password } = req.body;

        // Check if phone already exists
        const existing = await query('SELECT id FROM users WHERE phone = $1', [phone]);
        if (existing.rows.length) {
            return res.status(409).json({ success: false, message: 'Phone number already registered' });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

        // Create business
        const businessResult = await query(
            `INSERT INTO businesses (name, gstin, phone) VALUES ($1, $2, $3) RETURNING id`,
            [businessName, gstin || null, phone]
        );
        const businessId = businessResult.rows[0].id;

        // Create admin user
        const userResult = await query(
            `INSERT INTO users (business_id, name, phone, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5, 'admin') RETURNING id`,
            [businessId, ownerName, phone, email || null, passwordHash]
        );
        const userId = userResult.rows[0].id;

        // Generate and send phone OTP
        const otp = await otpService.createOTP(phone, 'signup');
        await otpService.sendPhoneOTP(phone, otp);

        res.status(201).json({
            success: true,
            message: 'Account created. Please verify your phone number with the OTP sent.',
            data: { userId, businessId },
        });
    } catch (err) {
        next(err);
    }
}

// ─────────────────────────────────────────────
// POST /api/auth/verify-otp
// ─────────────────────────────────────────────
async function verifyOtp(req, res, next) {
    try {
        const { phone, otp, purpose = 'signup' } = req.body;

        const isValid = await otpService.verifyOTP(phone, otp, purpose);
        if (!isValid) {
            return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
        }

        // Mark phone as verified
        await query(
            'UPDATE users SET is_phone_verified = TRUE WHERE phone = $1',
            [phone]
        );

        res.json({ success: true, message: 'Phone verified successfully' });
    } catch (err) {
        next(err);
    }
}

// ─────────────────────────────────────────────
// POST /api/auth/resend-otp
// ─────────────────────────────────────────────
async function resendOtp(req, res, next) {
    try {
        const { phone, purpose = 'signup' } = req.body;
        const otp = await otpService.createOTP(phone, purpose);
        await otpService.sendPhoneOTP(phone, otp);
        res.json({ success: true, message: 'OTP resent successfully' });
    } catch (err) {
        next(err);
    }
}

// ─────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────
async function login(req, res, next) {
    try {
        const { identifier, password } = req.body; // identifier = phone or email

        const { rows } = await query(
            `SELECT u.*, b.name as business_name FROM users u
       JOIN businesses b ON b.id = u.business_id
       WHERE (u.phone = $1 OR u.email = $1) AND u.is_active = TRUE`,
            [identifier]
        );

        if (!rows.length) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const user = rows[0];
        const isPasswordValid = await bcrypt.compare(password, user.password_hash);
        if (!isPasswordValid) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        if (!user.is_phone_verified) {
            return res.status(403).json({
                success: false,
                message: 'Phone not verified. Please verify your OTP first.',
                requiresVerification: true,
            });
        }

        // Generate tokens
        const tokenPayload = {
            userId: user.id,
            businessId: user.business_id,
            role: user.role,
        };

        const accessToken = jwtService.generateAccessToken(tokenPayload);
        const refreshToken = jwtService.generateRefreshToken(tokenPayload);
        const refreshTokenHash = jwtService.hashToken(refreshToken);

        // Store refresh token
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await query(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5)`,
            [user.id, refreshTokenHash, expiresAt, req.ip, req.headers['user-agent']]
        );

        // Update last login
        await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

        res.json({
            success: true,
            message: 'Login successful',
            data: {
                accessToken,
                refreshToken,
                user: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    email: user.email,
                    role: user.role,
                    businessId: user.business_id,
                    businessName: user.business_name,
                },
            },
        });
    } catch (err) {
        next(err);
    }
}

// ─────────────────────────────────────────────
// POST /api/auth/refresh
// ─────────────────────────────────────────────
async function refreshToken(req, res, next) {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(401).json({ success: false, message: 'Refresh token required' });
        }

        let payload;
        try {
            payload = jwtService.verifyRefreshToken(refreshToken);
        } catch {
            return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
        }

        const tokenHash = jwtService.hashToken(refreshToken);
        const { rows } = await query(
            `SELECT * FROM refresh_tokens WHERE token_hash = $1 AND is_revoked = FALSE AND expires_at > NOW()`,
            [tokenHash]
        );

        if (!rows.length) {
            return res.status(401).json({ success: false, message: 'Refresh token not found or revoked' });
        }

        // Rotate refresh token
        await query('UPDATE refresh_tokens SET is_revoked = TRUE WHERE token_hash = $1', [tokenHash]);

        const newAccessToken = jwtService.generateAccessToken({
            userId: payload.userId,
            businessId: payload.businessId,
            role: payload.role,
        });
        const newRefreshToken = jwtService.generateRefreshToken({
            userId: payload.userId,
            businessId: payload.businessId,
            role: payload.role,
        });
        const newRefreshHash = jwtService.hashToken(newRefreshToken);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        await query(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
            [payload.userId, newRefreshHash, expiresAt]
        );

        res.json({
            success: true,
            data: { accessToken: newAccessToken, refreshToken: newRefreshToken },
        });
    } catch (err) {
        next(err);
    }
}

// ─────────────────────────────────────────────
// POST /api/auth/logout
// ─────────────────────────────────────────────
async function logout(req, res, next) {
    try {
        const { refreshToken } = req.body;
        if (refreshToken) {
            const tokenHash = jwtService.hashToken(refreshToken);
            await query(
                'UPDATE refresh_tokens SET is_revoked = TRUE WHERE token_hash = $1',
                [tokenHash]
            );
        }
        res.json({ success: true, message: 'Logged out successfully' });
    } catch (err) {
        next(err);
    }
}

// ─────────────────────────────────────────────
// GET /api/auth/me
// ─────────────────────────────────────────────
async function getMe(req, res, next) {
    try {
        const { rows } = await query(
            `SELECT u.id, u.name, u.phone, u.email, u.role, u.is_phone_verified, u.is_email_verified,
              u.last_login, u.preferred_language,
              b.id as business_id, b.name as business_name, b.gstin, b.subscription_plan
       FROM users u JOIN businesses b ON b.id = u.business_id
       WHERE u.id = $1`,
            [req.user.userId]
        );
        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        res.json({ success: true, data: rows[0] });
    } catch (err) {
        next(err);
    }
}

module.exports = { signup, verifyOtp, resendOtp, login, refreshToken, logout, getMe };
