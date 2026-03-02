const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { verifyToken, authorizeRole } = require('../middleware/authMiddleware');
const { checkLowStock, sendPaymentReminders, sendGSTSnapshot, sendDailySummary } = require('../workers/alertWorker');

router.use(verifyToken);

// GET /api/alerts — List alerts for business
router.get('/', async (req, res, next) => {
    try {
        const { businessId } = req.user;
        const { type, resolved, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;
        let where = 'WHERE business_id = $1';
        const params = [businessId]; let pc = 1;
        if (type) { pc++; where += ` AND type = $${pc}`; params.push(type); }
        if (resolved !== undefined) { pc++; where += ` AND is_resolved = $${pc}`; params.push(resolved === 'true'); }
        pc++; params.push(parseInt(limit)); pc++; params.push(offset);
        const { rows } = await query(
            `SELECT * FROM alerts ${where} ORDER BY created_at DESC LIMIT $${pc - 1} OFFSET $${pc}`,
            params
        );
        res.json({ success: true, data: rows });
    } catch (err) { next(err); }
});

// PATCH /api/alerts/:id/resolve
router.patch('/:id/resolve', async (req, res, next) => {
    try {
        const { businessId } = req.user;
        const { rows } = await query(
            'UPDATE alerts SET is_resolved = TRUE, resolved_at = NOW() WHERE id = $1 AND business_id = $2 RETURNING *',
            [req.params.id, businessId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: 'Alert not found' });
        res.json({ success: true, data: rows[0] });
    } catch (err) { next(err); }
});

// POST /api/alerts/trigger — Manual trigger (admin only, for testing)
router.post('/trigger/:type', authorizeRole('admin'), async (req, res, next) => {
    try {
        const { type } = req.params;
        switch (type) {
            case 'low_stock': await checkLowStock(); break;
            case 'payment_reminder': await sendPaymentReminders(); break;
            case 'gst_snapshot': await sendGSTSnapshot(); break;
            case 'daily_summary': await sendDailySummary(); break;
            default: return res.status(400).json({ success: false, message: 'Unknown alert type' });
        }
        res.json({ success: true, message: `${type} alert job triggered` });
    } catch (err) { next(err); }
});

module.exports = router;
