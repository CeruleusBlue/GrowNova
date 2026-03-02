const { query, getClient } = require('../config/db');
const PDFDocument = require('pdfkit');

// GET /api/invoices
async function getInvoices(req, res, next) {
    try {
        const { businessId } = req.user;
        const { status, search, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let where = 'WHERE business_id = $1';
        const params = [businessId];
        let pc = 1;

        if (status) { pc++; where += ` AND status = $${pc}`; params.push(status); }
        if (search) {
            pc++; where += ` AND (customer_name ILIKE $${pc} OR invoice_number ILIKE $${pc})`;
            params.push(`%${search}%`);
        }

        const countRes = await query(`SELECT COUNT(*) FROM invoices ${where}`, params);
        pc++; params.push(parseInt(limit));
        pc++; params.push(offset);

        const { rows } = await query(
            `SELECT * FROM invoices ${where} ORDER BY created_at DESC LIMIT $${pc - 1} OFFSET $${pc}`,
            params
        );

        res.json({
            success: true,
            data: rows,
            pagination: { total: parseInt(countRes.rows[0].count), page: parseInt(page), limit: parseInt(limit) },
        });
    } catch (err) { next(err); }
}

// POST /api/invoices
async function createInvoice(req, res, next) {
    const client = await getClient();
    try {
        await client.query('BEGIN');
        const { businessId } = req.user;
        const { customerName, customerGstin, customerId, items, dueDate, notes, discount = 0 } = req.body;

        // Generate invoice number
        const countRes = await client.query(
            'SELECT COUNT(*) FROM invoices WHERE business_id = $1', [businessId]
        );
        const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${parseInt(countRes.rows[0].count) + 1}`;

        // Calculate totals
        let subtotal = 0, gstAmount = 0;
        for (const item of items) {
            const itemTotal = item.quantity * item.unitPrice;
            const itemGst = (itemTotal * (item.gstRate || 18)) / 100;
            subtotal += itemTotal;
            gstAmount += itemGst;
        }
        const totalAmount = subtotal + gstAmount - discount;

        const invoiceRes = await client.query(
            `INSERT INTO invoices 
        (business_id, customer_id, invoice_number, customer_name, customer_gstin,
         subtotal, gst_amount, discount, total_amount, due_date, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
            [businessId, customerId || null, invoiceNumber, customerName, customerGstin || null,
                subtotal, gstAmount, discount, totalAmount, dueDate || null, notes || null]
        );
        const invoice = invoiceRes.rows[0];

        // Insert line items
        for (const item of items) {
            const itemTotal = item.quantity * item.unitPrice;
            const itemGst = (itemTotal * (item.gstRate || 18)) / 100;
            await client.query(
                `INSERT INTO invoice_items 
          (invoice_id, inventory_id, product_name, quantity, unit, unit_price, gst_rate, gst_amount, total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
                [invoice.id, item.inventoryId || null, item.productName, item.quantity,
                item.unit || 'piece', item.unitPrice, item.gstRate || 18, itemGst, itemTotal]
            );

            // Deduct from inventory if linked
            if (item.inventoryId) {
                await client.query(
                    'UPDATE inventory SET stock_quantity = stock_quantity - $1 WHERE id = $2 AND business_id = $3',
                    [item.quantity, item.inventoryId, businessId]
                );
            }
        }

        // Update customer outstanding if linked
        if (customerId) {
            await client.query(
                'UPDATE customers SET outstanding = outstanding + $1 WHERE id = $2',
                [totalAmount, customerId]
            );
        }

        await client.query('COMMIT');
        res.status(201).json({ success: true, data: invoice, message: 'Invoice created' });
    } catch (err) {
        await client.query('ROLLBACK');
        next(err);
    } finally {
        client.release();
    }
}

// GET /api/invoices/:id
async function getInvoice(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;

        const invRes = await query(
            'SELECT * FROM invoices WHERE id = $1 AND business_id = $2', [id, businessId]
        );
        if (!invRes.rows.length) return res.status(404).json({ success: false, message: 'Invoice not found' });

        const itemsRes = await query('SELECT * FROM invoice_items WHERE invoice_id = $1', [id]);
        res.json({ success: true, data: { ...invRes.rows[0], items: itemsRes.rows } });
    } catch (err) { next(err); }
}

// PATCH /api/invoices/:id/status
async function updateInvoiceStatus(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;
        const { status } = req.body;

        const validStatuses = ['draft', 'sent', 'paid', 'overdue', 'cancelled'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid status' });
        }

        const paymentDate = status === 'paid' ? 'NOW()' : 'NULL';
        const { rows } = await query(
            `UPDATE invoices SET status = $1, payment_date = ${paymentDate === 'NOW()' ? 'NOW()' : 'NULL'}
       WHERE id = $2 AND business_id = $3 RETURNING *`,
            [status, id, businessId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: 'Invoice not found' });

        // If paid, clear customer outstanding
        if (status === 'paid' && rows[0].customer_id) {
            await query(
                'UPDATE customers SET outstanding = GREATEST(0, outstanding - $1) WHERE id = $2',
                [rows[0].total_amount, rows[0].customer_id]
            );
        }

        res.json({ success: true, data: rows[0] });
    } catch (err) { next(err); }
}

// GET /api/invoices/:id/pdf
async function generatePDF(req, res, next) {
    try {
        const { businessId } = req.user;
        const { id } = req.params;

        const invRes = await query(
            `SELECT i.*, b.name as biz_name, b.gstin as biz_gstin, b.address as biz_address, b.phone as biz_phone
       FROM invoices i JOIN businesses b ON b.id = i.business_id
       WHERE i.id = $1 AND i.business_id = $2`,
            [id, businessId]
        );
        if (!invRes.rows.length) return res.status(404).json({ success: false, message: 'Invoice not found' });

        const invoice = invRes.rows[0];
        const itemsRes = await query('SELECT * FROM invoice_items WHERE invoice_id = $1', [id]);

        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="Invoice-${invoice.invoice_number}.pdf"`);
        doc.pipe(res);

        // PDF Content
        doc.fontSize(20).fillColor('#1a1a2e').text('GrowNova OS', { align: 'left' });
        doc.fontSize(10).fillColor('#888').text(invoice.biz_name);
        doc.text(invoice.biz_address || '').text(`GSTIN: ${invoice.biz_gstin || 'N/A'}`);
        doc.moveDown();
        doc.fontSize(18).fillColor('#6c63ff').text(`INVOICE`, { align: 'right' });
        doc.fontSize(10).fillColor('#333')
            .text(`Invoice No: ${invoice.invoice_number}`, { align: 'right' })
            .text(`Date: ${new Date(invoice.created_at).toLocaleDateString('en-IN')}`, { align: 'right' });
        doc.moveDown(2);
        doc.fontSize(11).fillColor('#333').text(`Bill To: ${invoice.customer_name}`);
        if (invoice.customer_gstin) doc.text(`GSTIN: ${invoice.customer_gstin}`);
        doc.moveDown();

        // Items table
        doc.fontSize(10).fillColor('#6c63ff').text('Product', 50).moveUp().text('Qty', 280).moveUp().text('Price', 340).moveUp().text('GST', 400).moveUp().text('Total', 460);
        doc.moveTo(50, doc.y + 5).lineTo(550, doc.y + 5).stroke('#6c63ff');

        for (const item of itemsRes.rows) {
            doc.moveDown(0.5).fillColor('#333').fontSize(9)
                .text(item.product_name, 50).moveUp()
                .text(`${item.quantity} ${item.unit}`, 280).moveUp()
                .text(`₹${parseFloat(item.unit_price).toFixed(2)}`, 340).moveUp()
                .text(`₹${parseFloat(item.gst_amount).toFixed(2)}`, 400).moveUp()
                .text(`₹${parseFloat(item.total).toFixed(2)}`, 460);
        }

        doc.moveDown(2).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown().fontSize(11).fillColor('#333')
            .text(`Subtotal: ₹${parseFloat(invoice.subtotal).toFixed(2)}`, { align: 'right' })
            .text(`GST: ₹${parseFloat(invoice.gst_amount).toFixed(2)}`, { align: 'right' });
        if (invoice.discount > 0) doc.text(`Discount: -₹${parseFloat(invoice.discount).toFixed(2)}`, { align: 'right' });
        doc.fontSize(14).fillColor('#6c63ff').text(`Total: ₹${parseFloat(invoice.total_amount).toFixed(2)}`, { align: 'right' });

        doc.moveDown(3).fontSize(9).fillColor('#888')
            .text('Generated by GrowNova OS — WhatsApp-first Business OS for Indian MSMEs', { align: 'center' });

        doc.end();
    } catch (err) { next(err); }
}

module.exports = { getInvoices, createInvoice, getInvoice, updateInvoiceStatus, generatePDF };
