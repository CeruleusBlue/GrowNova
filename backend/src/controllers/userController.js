const { query } = require('../config/db');
const bcrypt = require('bcryptjs');

// GET /api/users — List users (admin only)
async function getUsers(req, res, next) {
    try {
        const { businessId } = req.user;
        const { rows } = await query(
            `SELECT id, name, phone, email, role, is_active, is_phone_verified, last_login, created_at
       FROM users WHERE business_id = $1 ORDER BY created_at`,
            [businessId]
        );
        res.json({ success: true, data: rows });
    } catch (err) { next(err); }
}

// POST /api/users — Create staff/sales_agent (admin only)
async function createUser(req, res, next) {
    try {
        const { businessId } = req.user;
        const { name, phone, email, password, role } = req.body;

        const existing = await query('SELECT id FROM users WHERE phone = $1', [phone]);
        if (existing.rows.length) return res.status(409).json({ success: false, message: 'Phone already registered' });

        const passwordHash = await bcrypt.hash(password, 12);
        const { rows } = await query(
            `INSERT INTO users (business_id, name, phone, email, password_hash, role, is_phone_verified)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE) RETURNING id, name, phone, email, role`,
            [businessId, name, phone, email, passwordHash, role || 'staff']
        );
        res.status(201).json({ success: true, data: rows[0], message: 'User created' });
    } catch (err) { next(err); }
}

// PUT /api/users/:id — Update user
async function updateUser(req, res, next) {
    try {
        const { businessId, userId, role: callerRole } = req.user;
        const { id } = req.params;

        // Staff can only update themselves
        if (callerRole !== 'admin' && id !== userId) {
            return res.status(403).json({ success: false, message: 'Access denied' });
        }

        const { name, email, preferredLanguage } = req.body;
        const { rows } = await query(
            `UPDATE users SET
        name = COALESCE($1, name),
        email = COALESCE($2, email),
        preferred_language = COALESCE($3, preferred_language)
       WHERE id = $4 AND business_id = $5
       RETURNING id, name, phone, email, role, preferred_language`,
            [name, email, preferredLanguage, id, businessId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
        res.json({ success: true, data: rows[0] });
    } catch (err) { next(err); }
}

// PATCH /api/users/:id/toggle — Enable/disable user (admin only)
async function toggleUser(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;
        const { rows } = await query(
            'UPDATE users SET is_active = NOT is_active WHERE id = $1 AND business_id = $2 RETURNING is_active',
            [id, businessId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
        res.json({ success: true, message: `User ${rows[0].is_active ? 'enabled' : 'disabled'}` });
    } catch (err) { next(err); }
}

// POST /api/users/change-password
async function changePassword(req, res, next) {
    try {
        const { userId } = req.user;
        const { currentPassword, newPassword } = req.body;

        const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [userId]);
        if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });

        const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
        if (!valid) return res.status(400).json({ success: false, message: 'Current password incorrect' });

        const newHash = await bcrypt.hash(newPassword, 12);
        await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);

        res.json({ success: true, message: 'Password changed successfully' });
    } catch (err) { next(err); }
}

module.exports = { getUsers, createUser, updateUser, toggleUser, changePassword };
