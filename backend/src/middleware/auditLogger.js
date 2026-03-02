const { query } = require('../config/db');
const logger = require('../config/logger');

// Audit logger middleware — logs all non-GET requests
async function auditLogger(req, res, next) {
    if (req.method === 'GET' || req.path.startsWith('/health')) {
        return next();
    }

    const originalSend = res.json.bind(res);
    res.json = function (body) {
        // Log after response
        setImmediate(async () => {
            try {
                const user = req.user;
                await query(
                    `INSERT INTO audit_logs (user_id, business_id, action, resource, resource_id, ip_address, user_agent, request_body)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [
                        user?.userId || null,
                        user?.businessId || null,
                        `${req.method} ${req.path}`,
                        req.path.split('/')[2] || null,
                        req.params?.id || null,
                        req.ip,
                        req.headers['user-agent'],
                        req.method !== 'GET' ? JSON.stringify(sanitizeBody(req.body)) : null,
                    ]
                );
            } catch (e) {
                logger.error('Audit log failed:', e.message);
            }
        });
        return originalSend(body);
    };

    next();
}

function sanitizeBody(body) {
    if (!body) return null;
    const sanitized = { ...body };
    delete sanitized.password;
    delete sanitized.passwordHash;
    delete sanitized.otp;
    delete sanitized.refreshToken;
    return sanitized;
}

module.exports = auditLogger;
