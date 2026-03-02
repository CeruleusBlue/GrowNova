const logger = require('../config/logger');

function errorHandler(err, req, res, next) {
    logger.error('Unhandled error:', {
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        path: req.path,
        method: req.method,
    });

    // Postgres unique violation
    if (err.code === '23505') {
        return res.status(409).json({ success: false, message: 'Duplicate entry: ' + err.detail });
    }

    // Postgres foreign key violation
    if (err.code === '23503') {
        return res.status(400).json({ success: false, message: 'Referenced record not found' });
    }

    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ success: false, message: 'Invalid token' });
    }

    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
    }

    // Validation errors
    if (err.name === 'ValidationError') {
        return res.status(400).json({ success: false, message: err.message });
    }

    const statusCode = err.statusCode || err.status || 500;
    const message = err.message || 'Internal server error';

    res.status(statusCode).json({
        success: false,
        message: process.env.NODE_ENV === 'production' && statusCode === 500
            ? 'Something went wrong. Please try again.'
            : message,
    });
}

module.exports = errorHandler;
