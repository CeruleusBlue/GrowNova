/**
 * NLP Intent Parser for GrowNova OS WhatsApp Bot
 * Rule-based + regex intent detection for common MSME commands
 * Supports English, Hindi, Hinglish patterns
 */

const INTENTS = {
    UPDATE_PRICE: 'UPDATE_PRICE',
    ADD_STOCK: 'ADD_STOCK',
    CHECK_STOCK: 'CHECK_STOCK',
    LOG_EXPENSE: 'LOG_EXPENSE',
    SEND_CATALOG: 'SEND_CATALOG',
    GET_SUMMARY: 'GET_SUMMARY',
    CREATE_INVOICE: 'CREATE_INVOICE',
    GET_HELP: 'GET_HELP',
    UNKNOWN: 'UNKNOWN',
};

const PATTERNS = [
    {
        intent: INTENTS.UPDATE_PRICE,
        patterns: [
            /update\s+price[:\s]+(.+?)\s+to\s+[₹]?\s*(\d+\.?\d*)\s*(?:\/(.+))?/i,
            /price\s+(?:change|update|set)[:\s]+(.+?)\s+(?:to|=|:)\s+[₹]?\s*(\d+\.?\d*)/i,
            /(.+?)\s+ka\s+price\s+[₹]?\s*(\d+\.?\d*)\s+karo/i,  // Hinglish
        ],
        extract: (match) => {
            const units = match[3] || 'piece';
            return { product: match[1]?.trim(), price: parseFloat(match[2]), unit: units };
        },
    },
    {
        intent: INTENTS.ADD_STOCK,
        patterns: [
            /add\s+(\d+\.?\d*)\s*(?:kg|pcs?|pieces?|units?|ltrs?|litres?|bags?|boxes?)?\s+(?:of\s+)?(.+)/i,
            /stock\s+add[:\s]+(\d+\.?\d*)\s*(?:kg|pcs?|units?)?\s+(.+)/i,
            /(\d+\.?\d*)\s*(?:kg|pcs?|units?)\s+(.+?)\s+(?:add|mila|daalo)/i,  // Hinglish
            /received?\s+(\d+\.?\d*)\s*(?:kg|pcs?|units?)?\s+(?:of\s+)?(.+)/i,
        ],
        extract: (match) => ({
            quantity: parseFloat(match[1]),
            product: match[2]?.trim(),
            unit: (match[0].match(/kg|litre?s?|bags?|boxes?|pcs?/i) || ['piece'])[0],
        }),
    },
    {
        intent: INTENTS.CHECK_STOCK,
        patterns: [
            /stock\s+check[:\s]+(.+)/i,
            /check\s+stock[:\s]+(.+)/i,
            /how\s+much\s+(?:stock|quantity)\s+(?:of\s+)?(.+)/i,
            /(.+?)\s+(?:ka\s+stock|kitna\s+hai|stock\s+batao)/i,  // Hinglish
            /kitna\s+bacha\s+hai[:\s]+(.+)/i,
        ],
        extract: (match) => ({ product: match[1]?.trim() }),
    },
    {
        intent: INTENTS.LOG_EXPENSE,
        patterns: [
            /expense[:\s]+[₹]?\s*(\d+\.?\d*)\s+(?:for\s+|on\s+)?(.+)/i,
            /spent?\s+[₹]?\s*(\d+\.?\d*)\s+(?:on\s+)?(.+)/i,
            /kharcha[:\s]+[₹]?\s*(\d+\.?\d*)\s+(.+)/i,  // Hindi
            /[₹]\s*(\d+\.?\d*)\s+(?:for\s+)?(.+)\s+(?:expense|kharcha)/i,
        ],
        extract: (match) => ({
            amount: parseFloat(match[1]),
            description: match[2]?.trim(),
            category: categorizeExpense(match[2]?.trim()),
        }),
    },
    {
        intent: INTENTS.SEND_CATALOG,
        patterns: [
            /(?:send|show|share)\s+(?:my\s+)?(?:product\s+)?catalog/i,
            /catalog\s+(?:send|bhejo|dikhao)/i,
            /products?\s+list/i,
            /item\s+list/i,
        ],
        extract: () => ({}),
    },
    {
        intent: INTENTS.GET_SUMMARY,
        patterns: [
            /(?:daily\s+)?summary/i,
            /aaj\s+ka\s+(?:report|summary)/i,
            /today[''s]?\s+(?:sales?\s+)?(?:report|summary|brief)/i,
            /report\s+(?:do|bhejo|dikhao)/i,
        ],
        extract: () => ({}),
    },
    {
        intent: INTENTS.GET_HELP,
        patterns: [/^help$/i, /^commands?$/i, /kya\s+kar\s+sakta\s+hai/i, /^hi$/i, /^hello$/i, /^namaste$/i],
        extract: () => ({}),
    },
];

const EXPENSE_CATEGORIES = {
    petrol: ['petrol', 'diesel', 'fuel', 'cng', 'gas station', 'pump'],
    transport: ['transport', 'logistics', 'courier', 'delivery', 'shipping', 'freight', 'auto', 'cab', 'uber'],
    utilities: ['electricity', 'bijli', 'water', 'internet', 'broadband', 'wifi', 'phone', 'mobile', 'recharge'],
    raw_material: ['material', 'raw', 'purchase', 'stock', 'inventory', 'goods'],
    food: ['food', 'tea', 'chai', 'lunch', 'dinner', 'restaurant', 'canteen', 'tiffin'],
    rent: ['rent', 'kiraya', 'office', 'shop'],
    salary: ['salary', 'wages', 'staff', 'worker', 'labour', 'mazdoor'],
    marketing: ['ad', 'advertisement', 'marketing', 'promotion', 'pamphlet', 'print'],
    maintenance: ['repair', 'maintenance', 'service', 'fix', 'spare', 'parts'],
};

function categorizeExpense(description) {
    if (!description) return 'other';
    const lower = description.toLowerCase();
    for (const [category, keywords] of Object.entries(EXPENSE_CATEGORIES)) {
        if (keywords.some(k => lower.includes(k))) return category;
    }
    return 'other';
}

function parseIntent(text) {
    if (!text || typeof text !== 'string') {
        return { intent: INTENTS.UNKNOWN, entities: {} };
    }

    const cleanText = text.trim();

    for (const { intent, patterns, extract } of PATTERNS) {
        for (const pattern of patterns) {
            const match = cleanText.match(pattern);
            if (match) {
                return {
                    intent,
                    entities: extract(match),
                    raw: cleanText,
                };
            }
        }
    }

    return { intent: INTENTS.UNKNOWN, entities: {}, raw: cleanText };
}

const HELP_TEXT = `🤖 *GrowNova OS Commands*

📦 *Inventory:*
• \`Stock check: Steel Rods\`
• \`Add 500kg Steel Rods\`
• \`Update Price: Denim to ₹85/mtr\`

💸 *Expenses:*
• \`Expense: ₹450 for Petrol\`
• (Send receipt image for OCR)

🧾 *Invoice & Catalog:*
• \`Send catalog\`
• \`Summary\`

Type any command to get started! 🚀`;

module.exports = { parseIntent, INTENTS, HELP_TEXT, categorizeExpense };
