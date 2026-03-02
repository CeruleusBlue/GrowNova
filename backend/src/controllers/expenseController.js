const { query } = require('../config/db');
const ocrService = require('../services/ocrService');
const path = require('path');

// GET /api/expenses
async function getExpenses(req, res, next) {
    try {
        const { businessId } = req.user;
        const { category, startDate, endDate, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let where = 'WHERE business_id = $1';
        const params = [businessId];
        let pc = 1;

        if (category) { pc++; where += ` AND category = $${pc}`; params.push(category); }
        if (startDate) { pc++; where += ` AND expense_date >= $${pc}`; params.push(startDate); }
        if (endDate) { pc++; where += ` AND expense_date <= $${pc}`; params.push(endDate); }

        const countRes = await query(`SELECT COUNT(*) FROM expenses ${where}`, params);
        const sumRes = await query(`SELECT COALESCE(SUM(amount), 0) as total FROM expenses ${where}`, params);

        pc++; params.push(parseInt(limit));
        pc++; params.push(offset);

        const { rows } = await query(
            `SELECT * FROM expenses ${where} ORDER BY expense_date DESC, created_at DESC LIMIT $${pc - 1} OFFSET $${pc}`,
            params
        );

        res.json({
            success: true,
            data: rows,
            summary: { total: parseFloat(sumRes.rows[0].total) },
            pagination: { total: parseInt(countRes.rows[0].count), page: parseInt(page), limit: parseInt(limit) },
        });
    } catch (err) { next(err); }
}

// POST /api/expenses
async function createExpense(req, res, next) {
    try {
        const { businessId, userId } = req.user;
        const { amount, category, description, vendorName, expenseDate } = req.body;

        const { rows } = await query(
            `INSERT INTO expenses (business_id, user_id, amount, category, description, vendor_name, expense_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [businessId, userId, amount, category, description, vendorName, expenseDate || new Date()]
        );

        res.status(201).json({ success: true, data: rows[0], message: 'Expense recorded' });
    } catch (err) { next(err); }
}

// DELETE /api/expenses/:id
async function deleteExpense(req, res, next) {
    try {
        const { businessId } = req.user;
        const { rowCount } = await query(
            'DELETE FROM expenses WHERE id = $1 AND business_id = $2',
            [req.params.id, businessId]
        );
        if (!rowCount) return res.status(404).json({ success: false, message: 'Expense not found' });
        res.json({ success: true, message: 'Expense deleted' });
    } catch (err) { next(err); }
}

// POST /api/expenses/ocr — Upload receipt and extract amount/category via OCR
async function uploadReceipt(req, res, next) {
    try {
        const { businessId, userId } = req.user;
        if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

        const imagePath = req.file.path;
        const { amount, category, rawText } = await ocrService.extractExpenseFromImage(imagePath);

        const { rows } = await query(
            `INSERT INTO expenses (business_id, user_id, amount, category, receipt_url, ocr_raw_text)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [businessId, userId, amount || 0, category || 'other', imagePath, rawText]
        );

        res.status(201).json({
            success: true,
            data: rows[0],
            ocr: { extractedAmount: amount, extractedCategory: category, rawText },
            message: 'Receipt processed via OCR',
        });
    } catch (err) { next(err); }
}

// GET /api/expenses/categories — Summary by category
async function getCategorySummary(req, res, next) {
    try {
        const { businessId } = req.user;
        const { month, year } = req.query;

        let where = 'WHERE business_id = $1';
        const params = [businessId];

        if (month && year) {
            where += ` AND EXTRACT(MONTH FROM expense_date) = $2 AND EXTRACT(YEAR FROM expense_date) = $3`;
            params.push(month, year);
        }

        const { rows } = await query(
            `SELECT category, SUM(amount) as total, COUNT(*) as count
       FROM expenses ${where}
       GROUP BY category ORDER BY total DESC`,
            params
        );

        res.json({ success: true, data: rows });
    } catch (err) { next(err); }
}

module.exports = { getExpenses, createExpense, deleteExpense, uploadReceipt, getCategorySummary };
