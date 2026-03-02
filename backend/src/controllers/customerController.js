const { query } = require('../config/db');
const logger = require('../config/logger');

// GET /api/customers — list all customers for the business
async function getCustomers(req, res, next) {
    try {
        const { search, page = 1, limit = 50 } = req.query;
        const offset = (page - 1) * limit;

        let sql = `
            SELECT id, name, phone, email, gstin, address, city, state,
                   outstanding_balance, total_purchases, created_at
            FROM customers
            WHERE business_id = $1
        `;
        const params = [req.user.businessId];

        if (search) {
            sql += ` AND (name ILIKE $2 OR phone ILIKE $2 OR email ILIKE $2)`;
            params.push(`%${search}%`);
            sql += ` ORDER BY name LIMIT $3 OFFSET $4`;
            params.push(limit, offset);
        } else {
            sql += ` ORDER BY name LIMIT $2 OFFSET $3`;
            params.push(limit, offset);
        }

        const { rows } = await query(sql, params);

        // Get total count
        const countSql = `SELECT COUNT(*) FROM customers WHERE business_id = $1` +
            (search ? ` AND (name ILIKE $2 OR phone ILIKE $2 OR email ILIKE $2)` : '');
        const countParams = search ? [req.user.businessId, `%${search}%`] : [req.user.businessId];
        const { rows: [{ count }] } = await query(countSql, countParams);

        res.json({
            success: true,
            data: rows,
            pagination: { page: Number(page), limit: Number(limit), total: Number(count) },
        });
    } catch (err) {
        next(err);
    }
}

// GET /api/customers/:id — single customer + invoice history
async function getCustomer(req, res, next) {
    try {
        const { rows } = await query(
            `SELECT * FROM customers WHERE id = $1 AND business_id = $2`,
            [req.params.id, req.user.businessId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: 'Customer not found' });

        // Get recent invoices for this customer
        const { rows: invoices } = await query(
            `SELECT id, invoice_number, total_amount, status, created_at
             FROM invoices WHERE business_id = $1 AND customer_name ILIKE $2
             ORDER BY created_at DESC LIMIT 10`,
            [req.user.businessId, rows[0].name]
        );

        res.json({ success: true, data: { ...rows[0], recentInvoices: invoices } });
    } catch (err) {
        next(err);
    }
}

// POST /api/customers — create customer
async function createCustomer(req, res, next) {
    try {
        const { name, phone, email, gstin, address, city, state } = req.body;

        if (!name || !phone) {
            return res.status(400).json({ success: false, message: 'Name and phone are required' });
        }

        // Check duplicate phone within business
        const { rows: existing } = await query(
            `SELECT id FROM customers WHERE business_id = $1 AND phone = $2`,
            [req.user.businessId, phone]
        );
        if (existing.length) {
            return res.status(409).json({ success: false, message: 'Customer with this phone already exists' });
        }

        const { rows } = await query(
            `INSERT INTO customers (business_id, name, phone, email, gstin, address, city, state)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [req.user.businessId, name, phone, email || null, gstin || null, address || null, city || null, state || null]
        );

        logger.info(`Customer created: ${name} by user ${req.user.id}`);
        res.status(201).json({ success: true, data: rows[0], message: 'Customer created successfully' });
    } catch (err) {
        next(err);
    }
}

// PUT /api/customers/:id — update customer
async function updateCustomer(req, res, next) {
    try {
        const { name, phone, email, gstin, address, city, state, outstanding_balance } = req.body;

        const { rows } = await query(
            `UPDATE customers
             SET name = COALESCE($1, name),
                 phone = COALESCE($2, phone),
                 email = COALESCE($3, email),
                 gstin = COALESCE($4, gstin),
                 address = COALESCE($5, address),
                 city = COALESCE($6, city),
                 state = COALESCE($7, state),
                 outstanding_balance = COALESCE($8, outstanding_balance),
                 updated_at = NOW()
             WHERE id = $9 AND business_id = $10
             RETURNING *`,
            [name, phone, email, gstin, address, city, state, outstanding_balance, req.params.id, req.user.businessId]
        );

        if (!rows.length) return res.status(404).json({ success: false, message: 'Customer not found' });
        res.json({ success: true, data: rows[0], message: 'Customer updated' });
    } catch (err) {
        next(err);
    }
}

// DELETE /api/customers/:id — soft delete (set active=false if we add that, or hard delete)
async function deleteCustomer(req, res, next) {
    try {
        const { rowCount } = await query(
            `DELETE FROM customers WHERE id = $1 AND business_id = $2`,
            [req.params.id, req.user.businessId]
        );
        if (!rowCount) return res.status(404).json({ success: false, message: 'Customer not found' });
        res.json({ success: true, message: 'Customer deleted' });
    } catch (err) {
        next(err);
    }
}

// PATCH /api/customers/:id/clear-balance — clear outstanding balance
async function clearBalance(req, res, next) {
    try {
        const { rows } = await query(
            `UPDATE customers SET outstanding_balance = 0, updated_at = NOW()
             WHERE id = $1 AND business_id = $2 RETURNING *`,
            [req.params.id, req.user.businessId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: 'Customer not found' });
        res.json({ success: true, data: rows[0], message: 'Balance cleared' });
    } catch (err) {
        next(err);
    }
}

module.exports = { getCustomers, getCustomer, createCustomer, updateCustomer, deleteCustomer, clearBalance };
