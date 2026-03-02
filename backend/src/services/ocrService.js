const logger = require('../config/logger');

/**
 * OCR Service — Extract text/expense data from receipt images
 * Uses Tesseract.js (local) or Google Vision API (cloud)
 */

async function extractTextFromImage(imagePath) {
    const provider = process.env.OCR_PROVIDER || 'tesseract';

    if (provider === 'google_vision') {
        return extractWithGoogleVision(imagePath);
    }
    return extractWithTesseract(imagePath);
}

async function extractWithTesseract(imagePath) {
    try {
        const Tesseract = require('tesseract.js');
        const { data: { text } } = await Tesseract.recognize(imagePath, 'eng+hin', {
            logger: (m) => { if (m.status === 'recognizing text') logger.debug(`OCR: ${(m.progress * 100).toFixed(0)}%`); },
        });
        return text;
    } catch (err) {
        logger.error('Tesseract OCR error:', err.message);
        throw err;
    }
}

async function extractWithGoogleVision(imagePath) {
    const fs = require('fs');
    const axios = require('axios');
    const apiKey = process.env.GOOGLE_VISION_API_KEY;

    if (!apiKey || apiKey === 'your_google_vision_api_key') {
        logger.info('[MOCK OCR] Returning mock text');
        return 'MOCK RECEIPT\nTotal: Rs. 450\nPetrol\nDate: 01/03/2026';
    }

    const imageData = fs.readFileSync(imagePath).toString('base64');
    const res = await axios.post(
        `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
        {
            requests: [{
                image: { content: imageData },
                features: [{ type: 'TEXT_DETECTION', maxResults: 1 }],
            }],
        }
    );
    return res.data.responses[0]?.fullTextAnnotation?.text || '';
}

// Extract expense data from OCR text
async function extractExpenseFromImage(imagePath) {
    let rawText = '';
    try {
        rawText = await extractTextFromImage(imagePath);
    } catch (err) {
        logger.error('OCR extraction failed:', err.message);
        return { amount: null, category: 'other', rawText: '' };
    }

    // Amount extraction: look for Rs., ₹, Total, Amount patterns
    let amount = null;
    const amountPatterns = [
        /(?:total|amount|grand\s*total|net\s*amount)[:\s₹Rs.]*(\d+\.?\d*)/i,
        /₹\s*(\d+\.?\d*)/,
        /Rs\.?\s*(\d+\.?\d*)/i,
        /(\d{2,6}\.?\d{0,2})\s*(?:Rs|₹|INR)/i,
        /(\d+\.?\d*)\s*(?:only|INR)\b/i,
    ];

    for (const pattern of amountPatterns) {
        const match = rawText.match(pattern);
        if (match) {
            amount = parseFloat(match[1]);
            break;
        }
    }

    // Category from keywords
    const { categorizeExpense } = require('./nlpService');
    const category = categorizeExpense(rawText);

    return { amount, category, rawText };
}

module.exports = { extractTextFromImage, extractExpenseFromImage };
