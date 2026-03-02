const axios = require('axios');
const logger = require('../config/logger');

// Language codes mapping
const LANG_CODES = {
    hi: 'hi',    // Hindi
    ta: 'ta',    // Tamil
    mr: 'mr',    // Marathi
    en: 'en',    // English
    'hi-Latn': 'hi', // Hinglish (treat as Hindi)
};

// Simple keyword-based language detection (fallback without API)
function detectLanguageLocally(text) {
    // Hindi Unicode range: \u0900-\u097F
    if (/[\u0900-\u097F]/.test(text)) return 'hi';
    // Tamil Unicode range: \u0B80-\u0BFF
    if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
    // Marathi uses Devanagari (same as Hindi block)
    // Hinglish keywords
    const hinglishWords = ['karo', 'hai', 'batao', 'kitna', 'mila', 'daalo', 'bhejo', 'dikhao', 'wala', 'kharcha', 'kiraya', 'nahi'];
    const lowerText = text.toLowerCase();
    if (hinglishWords.some(w => lowerText.includes(w))) return 'hi';
    return 'en';
}

async function translateToEnglish(text, sourceLang) {
    if (sourceLang === 'en' || !sourceLang) return text;

    const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
    if (!apiKey || apiKey === 'your_google_translate_api_key') {
        logger.info(`[MOCK TRANSLATE] ${sourceLang} → en: "${text}"`);
        return text; // Pass through without translation in dev
    }

    try {
        const res = await axios.post(
            `https://translation.googleapis.com/language/translate/v2?key=${apiKey}`,
            { q: text, source: sourceLang, target: 'en', format: 'text' }
        );
        return res.data.data.translations[0].translatedText;
    } catch (err) {
        logger.error('Translation error:', err.message);
        return text; // Fallback to original on error
    }
}

async function translateFromEnglish(text, targetLang) {
    if (targetLang === 'en' || !targetLang) return text;

    const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
    if (!apiKey || apiKey === 'your_google_translate_api_key') {
        logger.info(`[MOCK TRANSLATE] en → ${targetLang}: "${text}"`);
        return text;
    }

    try {
        const res = await axios.post(
            `https://translation.googleapis.com/language/translate/v2?key=${apiKey}`,
            { q: text, source: 'en', target: targetLang, format: 'text' }
        );
        return res.data.data.translations[0].translatedText;
    } catch (err) {
        logger.error('Translation error:', err.message);
        return text;
    }
}

async function detectAndTranslate(text) {
    const detectedLang = detectLanguageLocally(text);
    const englishText = await translateToEnglish(text, detectedLang);
    return { originalLang: detectedLang, englishText };
}

module.exports = { detectLanguageLocally, translateToEnglish, translateFromEnglish, detectAndTranslate };
