const { query } = require('../config/db');
const gstService = require('../services/gstService');

// GET /api/business/profile
async function getProfile(req, res, next) {
    try {
        const { businessId } = req.user;
        const { rows } = await query('SELECT * FROM businesses WHERE id = $1', [businessId]);
        if (!rows.length) return res.status(404).json({ success: false, message: 'Business not found' });
        res.json({ success: true, data: rows[0] });
    } catch (err) { next(err); }
}

// PUT /api/business/profile
async function updateProfile(req, res, next) {
    try {
        const { businessId } = req.user;
        const { name, gstin, pan, address, city, state, pincode, whatsappNumber, logoUrl } = req.body;
        const { rows } = await query(
            `UPDATE businesses SET
        name = COALESCE($1, name),
        pan = COALESCE($2, pan),
        address = COALESCE($3, address),
        city = COALESCE($4, city),
        state = COALESCE($5, state),
        pincode = COALESCE($6, pincode),
        whatsapp_number = COALESCE($7, whatsapp_number),
        logo_url = COALESCE($8, logo_url)
       WHERE id = $9 RETURNING *`,
            [name, pan, address, city, state, pincode, whatsappNumber, logoUrl, businessId]
        );
        res.json({ success: true, data: rows[0] });
    } catch (err) { next(err); }
}

// POST /api/business/verify-gstin
async function verifyGSTIN(req, res, next) {
    try {
        const { gstin } = req.body;
        const result = await gstService.verifyGSTIN(gstin);
        res.json({ success: true, data: result });
    } catch (err) { next(err); }
}

// GET /api/business/dashboard — KPI stats for dashboard cards
async function getDashboardStats(req, res, next) {
    try {
        const { businessId } = req.user;
        const today = new Date().toISOString().split('T')[0];
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

        const [
            todaySales, monthSales, pendingDues,
            totalInventory, lowStockCount, expenseMonth,
            recentInvoices, alertsCount,
        ] = await Promise.all([
            query(`SELECT COALESCE(SUM(total_amount),0) as total FROM invoices WHERE business_id=$1 AND DATE(created_at)=$2 AND status='paid'`, [businessId, today]),
            query(`SELECT COALESCE(SUM(total_amount),0) as total, COUNT(*) as count FROM invoices WHERE business_id=$1 AND DATE(created_at)>=$2 AND status='paid'`, [businessId, monthStart]),
            query(`SELECT COALESCE(SUM(total_amount),0) as total, COUNT(*) as count FROM invoices WHERE business_id=$1 AND status IN ('sent','overdue')`, [businessId]),
            query(`SELECT COUNT(*) as count, COALESCE(SUM(stock_quantity*price),0) as value FROM inventory WHERE business_id=$1 AND is_active=TRUE`, [businessId]),
            query(`SELECT COUNT(*) as count FROM inventory WHERE business_id=$1 AND stock_quantity<=low_stock_threshold AND is_active=TRUE`, [businessId]),
            query(`SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE business_id=$1 AND expense_date>=$2`, [businessId, monthStart]),
            query(`SELECT id, invoice_number, customer_name, total_amount, status, created_at FROM invoices WHERE business_id=$1 ORDER BY created_at DESC LIMIT 5`, [businessId]),
            query(`SELECT COUNT(*) as count FROM alerts WHERE business_id=$1 AND is_resolved=FALSE`, [businessId]),
        ]);

        res.json({
            success: true,
            data: {
                kpis: {
                    salesToday: parseFloat(todaySales.rows[0].total),
                    salesThisMonth: parseFloat(monthSales.rows[0].total),
                    invoicesThisMonth: parseInt(monthSales.rows[0].count),
                    pendingDues: parseFloat(pendingDues.rows[0].total),
                    pendingInvoices: parseInt(pendingDues.rows[0].count),
                    inventoryValue: parseFloat(totalInventory.rows[0].value),
                    totalProducts: parseInt(totalInventory.rows[0].count),
                    lowStockItems: parseInt(lowStockCount.rows[0].count),
                    expensesThisMonth: parseFloat(expenseMonth.rows[0].total),
                    unresolvedAlerts: parseInt(alertsCount.rows[0].count),
                },
                recentInvoices: recentInvoices.rows,
            },
        });
    } catch (err) { next(err); }
}

// GET /api/business/gst-snapshot
async function getGSTSnapshot(req, res, next) {
    try {
        const { businessId } = req.user;
        const { month, year } = req.query;
        const m = parseInt(month) || new Date().getMonth() + 1;
        const y = parseInt(year) || new Date().getFullYear();
        const startDate = `${y}-${String(m).padStart(2, '0')}-01`;
        const endDate = new Date(y, m, 0).toISOString().split('T')[0];

        const bizRes = await query('SELECT gstin FROM businesses WHERE id = $1', [businessId]);
        const gstin = bizRes.rows[0]?.gstin;

        const [salesRes, taxRes] = await Promise.all([
            query(
                `SELECT COALESCE(SUM(total_amount),0) as gross, COALESCE(SUM(gst_amount),0) as tax_collected,
                COALESCE(SUM(subtotal),0) as taxable
         FROM invoices WHERE business_id=$1 AND DATE(created_at) BETWEEN $2 AND $3 AND status='paid'`,
                [businessId, startDate, endDate]
            ),
            query(
                `SELECT COUNT(*) as invoice_count FROM invoices WHERE business_id=$1 AND DATE(created_at) BETWEEN $2 AND $3`,
                [businessId, startDate, endDate]
            ),
        ]);

        const itcData = gstin ? await gstService.fetchITC(gstin, `${String(m).padStart(2, '0')}${y}`) : null;

        res.json({
            success: true,
            data: {
                period: { month: m, year: y, startDate, endDate },
                gstin,
                taxableAmount: parseFloat(salesRes.rows[0].taxable),
                taxCollected: parseFloat(salesRes.rows[0].tax_collected),
                grossSales: parseFloat(salesRes.rows[0].gross),
                invoiceCount: parseInt(taxRes.rows[0].invoice_count),
                itc: itcData,
                dueDates: {
                    gstr1: `11/${m < 12 ? m + 1 : 1}/${m < 12 ? y : y + 1}`,
                    gstr3b: `20/${m < 12 ? m + 1 : 1}/${m < 12 ? y : y + 1}`,
                },
            },
        });
    } catch (err) { next(err); }
}

module.exports = { getProfile, updateProfile, verifyGSTIN, getDashboardStats, getGSTSnapshot };
