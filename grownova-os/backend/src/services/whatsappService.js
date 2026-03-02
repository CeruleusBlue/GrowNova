const axios = require('axios');
const logger = require('../config/logger');

const BASE_URL = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v18.0'}`;
const PHONE_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;

async function sendMessage(to, text) {
    if (!PHONE_ID || !TOKEN || TOKEN === 'your_whatsapp_access_token') {
        logger.info(`[MOCK WA] To: ${to} | Message: ${text}`);
        return { mock: true };
    }

    try {
        const res = await axios.post(
            `${BASE_URL}/${PHONE_ID}/messages`,
            {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to,
                type: 'text',
                text: { preview_url: false, body: text },
            },
            { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } }
        );
        return res.data;
    } catch (err) {
        logger.error('WhatsApp sendMessage error:', err.response?.data || err.message);
        throw err;
    }
}

async function sendInteractiveButtons(to, headerText, bodyText, buttons) {
    if (!PHONE_ID || !TOKEN || TOKEN === 'your_whatsapp_access_token') {
        logger.info(`[MOCK WA BUTTONS] To: ${to} | Body: ${bodyText}`);
        return { mock: true };
    }

    const formattedButtons = buttons.slice(0, 3).map((btn, i) => ({
        type: 'reply',
        reply: { id: btn.id || `btn_${i}`, title: btn.title.slice(0, 20) },
    }));

    const res = await axios.post(
        `${BASE_URL}/${PHONE_ID}/messages`,
        {
            messaging_product: 'whatsapp',
            to,
            type: 'interactive',
            interactive: {
                type: 'button',
                header: { type: 'text', text: headerText },
                body: { text: bodyText },
                action: { buttons: formattedButtons },
            },
        },
        { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } }
    );
    return res.data;
}

async function sendList(to, bodyText, buttonText, sections) {
    if (!PHONE_ID || !TOKEN || TOKEN === 'your_whatsapp_access_token') {
        logger.info(`[MOCK WA LIST] To: ${to} | Sections: ${sections.length}`);
        return { mock: true };
    }

    const res = await axios.post(
        `${BASE_URL}/${PHONE_ID}/messages`,
        {
            messaging_product: 'whatsapp',
            to,
            type: 'interactive',
            interactive: {
                type: 'list',
                body: { text: bodyText },
                action: { button: buttonText, sections },
            },
        },
        { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } }
    );
    return res.data;
}

async function sendTemplate(to, templateName, languageCode = 'en_US', components = []) {
    if (!PHONE_ID || !TOKEN || TOKEN === 'your_whatsapp_access_token') {
        logger.info(`[MOCK WA TEMPLATE] To: ${to} | Template: ${templateName}`);
        return { mock: true };
    }

    const res = await axios.post(
        `${BASE_URL}/${PHONE_ID}/messages`,
        {
            messaging_product: 'whatsapp',
            to,
            type: 'template',
            template: { name: templateName, language: { code: languageCode }, components },
        },
        { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } }
    );
    return res.data;
}

module.exports = { sendMessage, sendInteractiveButtons, sendList, sendTemplate };
