const jwtService = require('../services/jwtService');
const { query } = require('../config/db');

// ─────────────────────────────────────────────
// Verify JWT Access Token
// ─────────────────────────────────────────────
function verifyToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') && authHeader.slice(7);

    if (!token) {
        return res.status(401).json({ success: false, message: 'Access token required' });
    }

    try {
        const payload = jwtService.verifyAccessToken(token);
        req.user = payload; // { userId, businessId, role }
        next();
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
        }
        return res.status(401).json({ success: false, message: 'Invalid token' });
    }
}

// ─────────────────────────────────────────────
// Role-Based Authorization
// Usage: authorizeRole('admin') or authorizeRole('admin', 'staff')
// ─────────────────────────────────────────────
function authorizeRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Access denied. Required role(s): ${roles.join(', ')}`,
            });
        }
        next();
    };
}

// ─────────────────────────────────────────────
// Optional: Verify business ownership
// Ensures the user can only access their own business data
// ─────────────────────────────────────────────
function verifyBusinessAccess(req, res, next) {
    const businessId = req.params.businessId || req.body.businessId || req.query.businessId;
    if (businessId && businessId !== req.user.businessId) {
        return res.status(403).json({ success: false, message: 'Access denied to this business' });
    }
    next();
}

module.exports = { verifyToken, authorizeRole, verifyBusinessAccess };
