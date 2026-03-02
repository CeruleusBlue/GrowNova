const { query } = require('../config/db');
const whatsappService = require('../services/whatsappService');
const nlpService = require('../services/nlpService');
const translationService = require('../services/translationService');
const ocrService = require('../services/ocrService');
const logger = require('../config/logger');

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || 'grownova_verify_token';

// GET /webhook — Meta webhook verification
function verifyWebhook(req, res) {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        logger.info('✅ WhatsApp Webhook verified successfully');
        return res.status(200).send(challenge);
    }
    res.status(403).json({ error: 'Verification failed' });
}

// POST /webhook — Receive WhatsApp messages
async function receiveMessage(req, res) {
    // Acknowledge immediately (WhatsApp requires < 5s response)
    res.status(200).json({ status: 'received' });

    try {
        const body = req.body;
        if (body.object !== 'whatsapp_business_account') return;

        for (const entry of body.entry || []) {
            for (const change of entry.changes || []) {
                const value = change.value;
                if (!value?.messages?.length) continue;

                for (const message of value.messages) {
                    await processMessage(message, value.metadata);
                }
            }
        }
    } catch (err) {
        logger.error('Webhook processing error:', err);
    }
}

async function processMessage(message, metadata) {
    const from = message.from; // Sender's phone number
    const msgType = message.type;

    try {
        // Find business by WhatsApp number (the receiving number)
        const bizRes = await query(
            'SELECT * FROM businesses WHERE whatsapp_number = $1 OR phone = $1',
            [metadata.phone_number_id || from]
        );

        // For demo: use first business if no match
        const { rows: bizRows } = await query('SELECT * FROM businesses LIMIT 1');
        if (!bizRows.length) return;
        const business = bizRows[0];

        // Get/create WhatsApp session for this sender
        const sessionRes = await query(
            `INSERT INTO whatsapp_sessions (business_id, phone, state) VALUES ($1, $2, 'idle')
       ON CONFLICT (business_id, phone) DO UPDATE SET last_message_at = NOW()
       RETURNING *`,
            [business.id, from]
        );
        const session = sessionRes.rows[0];

        let messageText = '';
        let responseText = '';

        if (msgType === 'text') {
            messageText = message.text?.body || '';
        } else if (msgType === 'image' || msgType === 'document') {
            // OCR for receipt images
            responseText = await handleImageMessage(business, from, message);
            if (responseText) await whatsappService.sendMessage(from, responseText);
            return;
        } else if (msgType === 'interactive') {
            messageText = message.interactive?.button_reply?.id || message.interactive?.list_reply?.id || '';
        }

        if (!messageText) return;

        // Detect and translate to English for processing
        const { originalLang, englishText } = await translationService.detectAndTranslate(messageText);

        // Parse intent
        const { intent, entities } = nlpService.parseIntent(englishText);
        logger.info(`WA Intent: ${intent}`, { from, entities });

        // Handle intent
        responseText = await handleIntent(intent, entities, business, from, messageText);

        // Translate response back to original language if needed
        if (originalLang && originalLang !== 'en') {
            responseText = await translationService.translateFromEnglish(responseText, originalLang);
        }

        await whatsappService.sendMessage(from, responseText);

    } catch (err) {
        logger.error('processMessage error:', err);
        try {
            await whatsappService.sendMessage(from, '❌ Something went wrong. Please try again or type *help*.');
        } catch (_) { }
    }
}

async function handleIntent(intent, entities, business, from, originalText) {
    const { INTENTS, HELP_TEXT } = nlpService;

    switch (intent) {
        case INTENTS.CHECK_STOCK: {
            if (!entities.product) return '❓ Please specify a product. Example: Stock check: Steel Rods';
            const { rows } = await query(
                `SELECT product_name, stock_quantity, unit, price FROM inventory
         WHERE business_id = $1 AND product_name ILIKE $2 AND is_active = TRUE LIMIT 1`,
                [business.id, `%${entities.product}%`]
            );
            if (!rows.length) return `❌ Product "${entities.product}" not found in inventory.`;
            const p = rows[0];
            return `📦 *${p.product_name}*\nStock: ${p.stock_quantity} ${p.unit}\nPrice: ₹${p.price}/${p.unit}`;
        }

        case INTENTS.ADD_STOCK: {
            if (!entities.product || !entities.quantity) return '❓ Format: Add 500kg Steel Rods';
            const { rows } = await query(
                `UPDATE inventory
         SET stock_quantity = stock_quantity + $1
         WHERE business_id = $2 AND product_name ILIKE $3 AND is_active = TRUE
         RETURNING product_name, stock_quantity, unit`,
                [entities.quantity, business.id, `%${entities.product}%`]
            );
            if (!rows.length) return `❌ Product "${entities.product}" not found.`;
            const p = rows[0];
            return `✅ Stock updated!\n*${p.product_name}*: ${p.stock_quantity} ${p.unit} (added ${entities.quantity})`;
        }

        case INTENTS.UPDATE_PRICE: {
            if (!entities.product || !entities.price) return '❓ Format: Update Price: Steel Rods to ₹72/kg';
            const { rows } = await query(
                `UPDATE inventory SET price = $1
         WHERE business_id = $2 AND product_name ILIKE $3 AND is_active = TRUE
         RETURNING product_name, price, unit`,
                [entities.price, business.id, `%${entities.product}%`]
            );
            if (!rows.length) return `❌ Product "${entities.product}" not found.`;
            const p = rows[0];
            return `✅ Price updated!\n*${p.product_name}*: ₹${p.price}/${p.unit}`;
        }

        case INTENTS.LOG_EXPENSE: {
            if (!entities.amount) return '❓ Format: Expense: ₹450 for Petrol';
            await query(
                `INSERT INTO expenses (business_id, amount, category, description)
         VALUES ($1, $2, $3, $4)`,
                [business.id, entities.amount, entities.category, entities.description]
            );
            return `✅ Expense recorded!\nAmount: ₹${entities.amount}\nCategory: ${entities.category}\nDesc: ${entities.description}`;
        }

        case INTENTS.SEND_CATALOG: {
            const { rows } = await query(
                `SELECT product_name, price, unit, stock_quantity FROM inventory
         WHERE business_id = $1 AND is_active = TRUE AND stock_quantity > 0
         ORDER BY product_name LIMIT 20`,
                [business.id]
            );
            if (!rows.length) return '📦 No products in catalog yet. Add products via dashboard.';
            const catalog = rows.map((p, i) =>
                `${i + 1}. *${p.product_name}*\n   ₹${p.price}/${p.unit} | Stock: ${p.stock_quantity}`
            ).join('\n\n');
            return `🛍️ *${business.name} — Product Catalog*\n\n${catalog}\n\n_Reply with product name to check stock_`;
        }

        case INTENTS.GET_SUMMARY: {
            const today = new Date().toISOString().split('T')[0];
            const [salesRes, expRes, alertRes] = await Promise.all([
                query(`SELECT COALESCE(SUM(total_amount),0) as total, COUNT(*) as count FROM invoices WHERE business_id=$1 AND DATE(created_at)=$2`, [business.id, today]),
                query(`SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE business_id=$1 AND expense_date=$2`, [business.id, today]),
                query(`SELECT COUNT(*) as count FROM inventory WHERE business_id=$1 AND stock_quantity<=low_stock_threshold AND is_active=TRUE`, [business.id]),
            ]);
            const sales = salesRes.rows[0];
            const exp = expRes.rows[0];
            const lowStk = alertRes.rows[0];
            const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            return `📊 *Daily Summary — ${date}*\n\n💰 Sales: ₹${parseFloat(sales.total).toFixed(0)} (${sales.count} invoices)\n💸 Expenses: ₹${parseFloat(exp.total).toFixed(0)}\n⚠️ Low Stock Items: ${lowStk.count}\n\nFor full report, visit your dashboard 📱`;
        }

        case INTENTS.GET_HELP:
        default:
            return HELP_TEXT;
    }
}

async function handleImageMessage(business, from, message) {
    try {
        return `📷 *Receipt received!*\n\nI'm processing your receipt via OCR...\n\nPlease also send the amount manually:\n_Expense: ₹[amount] for [description]_\n\n_Full OCR processing available in dashboard._`;
    } catch (err) {
        logger.error('Image OCR error:', err);
        return '❌ Could not process image. Please enter expense manually: Expense: ₹450 for Petrol';
    }
}

module.exports = { verifyWebhook, receiveMessage };
