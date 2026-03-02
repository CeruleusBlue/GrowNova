const { query } = require('../config/db');
const logger = require('../config/logger');

// GET /api/inventory
async function getInventory(req, res, next) {
    try {
        const { businessId } = req.user;
        const { search, category, lowStock, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = 'WHERE i.business_id = $1 AND i.is_active = TRUE';
        const params = [businessId];
        let paramCount = 1;

        if (search) {
            paramCount++;
            whereClause += ` AND (i.product_name ILIKE $${paramCount} OR i.sku ILIKE $${paramCount})`;
            params.push(`%${search}%`);
        }
        if (category) {
            paramCount++;
            whereClause += ` AND i.category = $${paramCount}`;
            params.push(category);
        }
        if (lowStock === 'true') {
            whereClause += ' AND i.stock_quantity <= i.low_stock_threshold';
        }

        const countResult = await query(
            `SELECT COUNT(*) FROM inventory i ${whereClause}`,
            params
        );

        paramCount++;
        params.push(parseInt(limit));
        paramCount++;
        params.push(offset);

        const { rows } = await query(
            `SELECT i.* FROM inventory i ${whereClause}
       ORDER BY i.product_name ASC
       LIMIT $${paramCount - 1} OFFSET $${paramCount}`,
            params
        );

        res.json({
            success: true,
            data: rows,
            pagination: {
                total: parseInt(countResult.rows[0].count),
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(countResult.rows[0].count / limit),
            },
        });
    } catch (err) {
        next(err);
    }
}

// POST /api/inventory
async function createProduct(req, res, next) {
    try {
        const { businessId } = req.user;
        const {
            productName, sku, description, category, unit, price, costPrice,
            stockQuantity, lowStockThreshold, warehouseLocation, gstRate, hsnCode,
        } = req.body;

        const { rows } = await query(
            `INSERT INTO inventory 
        (business_id, product_name, sku, description, category, unit, price, cost_price,
         stock_quantity, low_stock_threshold, warehouse_location, gst_rate, hsn_code)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING *`,
            [businessId, productName, sku, description, category, unit || 'piece',
                price, costPrice || 0, stockQuantity || 0, lowStockThreshold || 10,
                warehouseLocation, gstRate || 18, hsnCode]
        );

        res.status(201).json({ success: true, data: rows[0], message: 'Product created' });
    } catch (err) {
        next(err);
    }
}

// GET /api/inventory/:id
async function getProduct(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;

        const { rows } = await query(
            'SELECT * FROM inventory WHERE id = $1 AND business_id = $2 AND is_active = TRUE',
            [id, businessId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: 'Product not found' });

        res.json({ success: true, data: rows[0] });
    } catch (err) {
        next(err);
    }
}

// PUT /api/inventory/:id
async function updateProduct(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;
        const {
            productName, sku, description, category, unit, price, costPrice,
            stockQuantity, lowStockThreshold, warehouseLocation, gstRate, hsnCode,
        } = req.body;

        const { rows } = await query(
            `UPDATE inventory SET
        product_name = COALESCE($1, product_name),
        sku = COALESCE($2, sku),
        description = COALESCE($3, description),
        category = COALESCE($4, category),
        unit = COALESCE($5, unit),
        price = COALESCE($6, price),
        cost_price = COALESCE($7, cost_price),
        stock_quantity = COALESCE($8, stock_quantity),
        low_stock_threshold = COALESCE($9, low_stock_threshold),
        warehouse_location = COALESCE($10, warehouse_location),
        gst_rate = COALESCE($11, gst_rate),
        hsn_code = COALESCE($12, hsn_code)
       WHERE id = $13 AND business_id = $14
       RETURNING *`,
            [productName, sku, description, category, unit, price, costPrice,
                stockQuantity, lowStockThreshold, warehouseLocation, gstRate, hsnCode,
                id, businessId]
        );

        if (!rows.length) return res.status(404).json({ success: false, message: 'Product not found' });
        res.json({ success: true, data: rows[0], message: 'Product updated' });
    } catch (err) {
        next(err);
    }
}

// DELETE /api/inventory/:id (soft delete)
async function deleteProduct(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;

        const { rowCount } = await query(
            'UPDATE inventory SET is_active = FALSE WHERE id = $1 AND business_id = $2',
            [id, businessId]
        );
        if (!rowCount) return res.status(404).json({ success: false, message: 'Product not found' });

        res.json({ success: true, message: 'Product deleted' });
    } catch (err) {
        next(err);
    }
}

// PATCH /api/inventory/:id/stock — Quick stock adjustment
async function adjustStock(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;
        const { adjustment, reason } = req.body; // positive = add, negative = reduce

        const { rows } = await query(
            `UPDATE inventory 
       SET stock_quantity = GREATEST(0, stock_quantity + $1)
       WHERE id = $2 AND business_id = $3
       RETURNING *`,
            [adjustment, id, businessId]
        );

        if (!rows.length) return res.status(404).json({ success: false, message: 'Product not found' });
        res.json({ success: true, data: rows[0], message: 'Stock adjusted' });
    } catch (err) {
        next(err);
    }
}

module.exports = { getInventory, createProduct, getProduct, updateProduct, deleteProduct, adjustStock };
