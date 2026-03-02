const cron = require('node-cron');
const { query } = require('../config/db');
const whatsappService = require('../services/whatsappService');
const logger = require('../config/logger');

// ─────────────────────────────────────────────
// JOB 1: Low Stock Alert — runs every 5 minutes
// ─────────────────────────────────────────────
async function checkLowStock() {
    try {
        const { rows: lowStockItems } = await query(`
      SELECT i.id, i.product_name, i.stock_quantity, i.low_stock_threshold, i.unit,
             b.id as business_id, b.whatsapp_number, b.phone, b.name as biz_name
      FROM inventory i
      JOIN businesses b ON b.id = i.business_id
      WHERE i.stock_quantity <= i.low_stock_threshold AND i.is_active = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM alerts a
          WHERE a.business_id = i.business_id AND a.reference_id = i.id
            AND a.type = 'low_stock' AND a.is_resolved = FALSE
            AND a.created_at > NOW() - INTERVAL '4 hours'
        )
    `);

        for (const item of lowStockItems) {
            const message = `⚠️ *Low Stock Alert!*\n\n📦 ${item.product_name}\nCurrent Stock: ${item.stock_quantity} ${item.unit}\nThreshold: ${item.low_stock_threshold} ${item.unit}\n\nPlease reorder soon!`;

            // Create alert record
            await query(
                `INSERT INTO alerts (business_id, type, title, message, reference_id, sent_via)
         VALUES ($1, 'low_stock', $2, $3, $4, 'whatsapp')`,
                [item.business_id, `Low Stock: ${item.product_name}`, message, item.id]
            );

            // Send WhatsApp notification
            const phone = item.whatsapp_number || item.phone;
            if (phone) {
                await whatsappService.sendMessage(phone, message);
                await query('UPDATE alerts SET is_sent = TRUE WHERE reference_id = $1 AND type = $2', [item.id, 'low_stock']);
            }

            logger.info(`Low stock alert sent for: ${item.product_name} (Biz: ${item.biz_name})`);
        }

        if (lowStockItems.length > 0) {
            logger.info(`Low stock check: ${lowStockItems.length} alerts sent`);
        }
    } catch (err) {
        logger.error('Low stock check error:', err.message);
    }
}

// ─────────────────────────────────────────────
// JOB 2: Payment Reminder — runs daily at 10AM
// ─────────────────────────────────────────────
async function sendPaymentReminders() {
    try {
        const { rows: overdueInvoices } = await query(`
      SELECT i.id, i.invoice_number, i.customer_name, i.total_amount, i.due_date,
             b.whatsapp_number, b.phone, b.name as biz_name, b.id as business_id
      FROM invoices i
      JOIN businesses b ON b.id = i.business_id
      WHERE i.status IN ('sent', 'overdue')
        AND i.due_date <= NOW() + INTERVAL '3 days'
        AND i.due_date >= NOW() - INTERVAL '30 days'
    `);

        // Update status of truly overdue invoices
        await query(`
      UPDATE invoices SET status = 'overdue'
      WHERE status = 'sent' AND due_date < NOW()
    `);

        for (const inv of overdueInvoices) {
            const daysLeft = Math.ceil((new Date(inv.due_date) - new Date()) / (1000 * 60 * 60 * 24));
            const statusText = daysLeft < 0 ? `⛔ OVERDUE by ${Math.abs(daysLeft)} days` : `⏰ Due in ${daysLeft} day(s)`;

            const message = `💰 *Payment Reminder*\n\nInvoice: ${inv.invoice_number}\nCustomer: ${inv.customer_name}\nAmount: ₹${parseFloat(inv.total_amount).toFixed(2)}\nDue: ${new Date(inv.due_date).toLocaleDateString('en-IN')}\n${statusText}\n\nPlease follow up with your customer.`;

            await query(
                `INSERT INTO alerts (business_id, type, title, message, reference_id, sent_via)
         VALUES ($1, 'payment_due', $2, $3, $4, 'whatsapp')
         ON CONFLICT DO NOTHING`,
                [inv.business_id, `Payment Due: ${inv.invoice_number}`, message, inv.id]
            );

            const phone = inv.whatsapp_number || inv.phone;
            if (phone) {
                await whatsappService.sendMessage(phone, message);
            }
        }

        logger.info(`Payment reminders: ${overdueInvoices.length} sent`);
    } catch (err) {
        logger.error('Payment reminder error:', err.message);
    }
}

// ─────────────────────────────────────────────
// JOB 3: GST Liability Snapshot — daily at 6PM
// ─────────────────────────────────────────────
async function sendGSTSnapshot() {
    try {
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        const today = now.toISOString().split('T')[0];

        const { rows: businesses } = await query('SELECT * FROM businesses WHERE subscription_plan != $1', ['free']);

        for (const biz of businesses) {
            const [salesRes, expRes] = await Promise.all([
                query(
                    `SELECT COALESCE(SUM(gst_amount), 0) as total_gst_collected,
                  COALESCE(SUM(total_amount), 0) as total_sales
           FROM invoices WHERE business_id = $1 AND status = 'paid'
           AND DATE(created_at) BETWEEN $2 AND $3`,
                    [biz.id, monthStart, today]
                ),
                query(
                    `SELECT COALESCE(SUM(amount), 0) as total_expenses
           FROM expenses WHERE business_id = $1
           AND expense_date BETWEEN $2 AND $3`,
                    [biz.id, monthStart, today]
                ),
            ]);

            const gstCollected = parseFloat(salesRes.rows[0].total_gst_collected);
            const totalSales = parseFloat(salesRes.rows[0].total_sales);
            const totalExpenses = parseFloat(expRes.rows[0].total_expenses);
            const monthName = now.toLocaleString('en-IN', { month: 'long' });

            const message = `🧾 *GST Snapshot — ${monthName} ${now.getFullYear()}*\n\n💰 Total Sales: ₹${totalSales.toFixed(2)}\n🔷 GST Collected: ₹${gstCollected.toFixed(2)}\n💸 Total Expenses: ₹${totalExpenses.toFixed(2)}\n\n📅 GSTR-1 due: 11th of next month\n📅 GSTR-3B due: 20th of next month\n\n_Visit dashboard for detailed GST report_`;

            await query(
                `INSERT INTO alerts (business_id, type, title, message, sent_via)
         VALUES ($1, 'gst_reminder', 'Monthly GST Snapshot', $2, 'whatsapp')`,
                [biz.id, message]
            );

            const phone = biz.whatsapp_number || biz.phone;
            if (phone) await whatsappService.sendMessage(phone, message);
        }

        logger.info(`GST snapshots sent to ${businesses.length} businesses`);
    } catch (err) {
        logger.error('GST snapshot error:', err.message);
    }
}

// ─────────────────────────────────────────────
// JOB 4: Daily Summary Brief — every day at 8PM
// ─────────────────────────────────────────────
async function sendDailySummary() {
    try {
        const today = new Date().toISOString().split('T')[0];
        const { rows: businesses } = await query('SELECT * FROM businesses');

        for (const biz of businesses) {
            const [salesR, expR, invR, lowStR] = await Promise.all([
                query(`SELECT COALESCE(SUM(total_amount),0) as total, COUNT(*) as count FROM invoices WHERE business_id=$1 AND DATE(created_at)=$2 AND status='paid'`, [biz.id, today]),
                query(`SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE business_id=$1 AND expense_date=$2`, [biz.id, today]),
                query(`SELECT COUNT(*) as count FROM invoices WHERE business_id=$1 AND DATE(created_at)=$2`, [biz.id, today]),
                query(`SELECT COUNT(*) as count FROM inventory WHERE business_id=$1 AND stock_quantity<=low_stock_threshold AND is_active=TRUE`, [biz.id]),
            ]);

            const sales = parseFloat(salesR.rows[0].total);
            const invoices = parseInt(invR.rows[0].count);
            const exp = parseFloat(expR.rows[0].total);
            const low = parseInt(lowStR.rows[0].count);
            const net = sales - exp;

            const dateStr = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
            const message = `🌟 *GrowNova OS — Daily Brief*\n📅 ${dateStr}\n\n` +
                `💰 *Sales Today:* ₹${sales.toFixed(0)}\n` +
                `🧾 *Invoices:* ${invoices}\n` +
                `💸 *Expenses:* ₹${exp.toFixed(0)}\n` +
                `📊 *Net:* ₹${net.toFixed(0)}\n` +
                `${low > 0 ? `⚠️ *Low Stock Items:* ${low}\n` : ''}` +
                `\n_Type *summary* any time for updates_\n_Powered by GrowNova OS 🚀_`;

            const phone = biz.whatsapp_number || biz.phone;
            if (phone) await whatsappService.sendMessage(phone, message);
        }

        logger.info(`Daily summaries sent to ${businesses.length} businesses`);
    } catch (err) {
        logger.error('Daily summary error:', err.message);
    }
}

// ─────────────────────────────────────────────
// Start all workers
// ─────────────────────────────────────────────
function start() {
    // Low stock check every 5 minutes
    cron.schedule(process.env.ALERT_LOW_STOCK_CRON || '*/5 * * * *', checkLowStock, {
        scheduled: true, timezone: 'Asia/Kolkata',
    });

    // Payment reminders at 10:00 AM IST daily
    cron.schedule(process.env.ALERT_PAYMENT_REMINDER_CRON || '0 10 * * *', sendPaymentReminders, {
        scheduled: true, timezone: 'Asia/Kolkata',
    });

    // GST snapshot at 6:00 PM IST daily
    cron.schedule(process.env.ALERT_GST_SNAPSHOT_CRON || '0 18 * * *', sendGSTSnapshot, {
        scheduled: true, timezone: 'Asia/Kolkata',
    });

    // Daily summary at 8:00 PM IST daily
    cron.schedule(process.env.ALERT_DAILY_SUMMARY_CRON || '0 20 * * *', sendDailySummary, {
        scheduled: true, timezone: 'Asia/Kolkata',
    });

    logger.info('⏰ Alert workers scheduled (IST timezone)');
}

module.exports = { start, checkLowStock, sendPaymentReminders, sendGSTSnapshot, sendDailySummary };
