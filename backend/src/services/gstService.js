/**
 * GST Service — GrowNova OS
 * GSP (GST Suvidha Provider) integration layer
 * Currently uses mock implementations — plug in real GSP credentials via .env
 */

const axios = require('axios');
const logger = require('../config/logger');

const GSP_BASE_URL = process.env.GSP_BASE_URL || 'https://gsp.cleartax.in/api';
const GSP_API_KEY = process.env.GSP_API_KEY;

// Valid GSTIN format: 2 digits (state code) + 10 alphanumeric (PAN) + 1 digit + Z + 1 checksum
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

/**
 * Verify GSTIN validity
 * @param {string} gstin
 * @returns {object} { valid, state, businessName, type }
 */
async function verifyGSTIN(gstin) {
    if (!gstin || !GSTIN_REGEX.test(gstin.toUpperCase())) {
        return { valid: false, error: 'Invalid GSTIN format' };
    }

    const stateCode = parseInt(gstin.substring(0, 2));
    const stateName = STATE_CODES[stateCode] || 'Unknown';

    // Mock: If no GSP API key, return basic validation
    if (!GSP_API_KEY || GSP_API_KEY === 'your_gsp_api_key') {
        logger.info(`[MOCK GST] verifyGSTIN: ${gstin}`);
        return {
            valid: true,
            gstin: gstin.toUpperCase(),
            state: stateName,
            stateCode,
            businessName: 'MOCK BUSINESS NAME (configure GSP for real data)',
            registrationStatus: 'Active',
            type: 'Regular',
            mock: true,
        };
    }

    try {
        const res = await axios.get(`${GSP_BASE_URL}/v0.3/returns/gstpayers/${gstin}`, {
            headers: { 'x-cleartax-auth-token': GSP_API_KEY },
        });
        return { valid: true, ...res.data };
    } catch (err) {
        logger.error('verifyGSTIN API error:', err.message);
        return { valid: false, error: 'Could not verify GSTIN with GSP' };
    }
}

/**
 * File GSTR-1 (Outward supplies)
 * @param {object} data - { gstin, period, invoices }
 */
async function fileGSTReturn(data) {
    logger.info(`[MOCK GST] fileGSTReturn for ${data.gstin} period: ${data.period}`);
    return {
        success: true,
        arn: `ARN${Date.now()}`,
        status: 'Filed',
        message: 'MOCK: GST return filing. Integrate real GSP API for production.',
        filedAt: new Date().toISOString(),
    };
}

/**
 * Fetch Input Tax Credit (ITC) available
 * @param {string} gstin
 * @param {string} period - Format: MMYYYY
 */
async function fetchITC(gstin, period) {
    logger.info(`[MOCK GST] fetchITC for ${gstin} period: ${period}`);
    return {
        gstin,
        period,
        itcAvailable: 0,
        itcClaimed: 0,
        itcPending: 0,
        message: 'MOCK: Configure real GSP credentials to fetch actual ITC data.',
        mock: true,
    };
}

/**
 * Compute GST on an amount
 */
function computeGST(amount, gstRate = 18, gstType = 'IGST') {
    const gstAmount = (amount * gstRate) / 100;
    if (gstType === 'IGST') {
        return { igst: gstAmount, cgst: 0, sgst: 0, total: amount + gstAmount };
    }
    return { igst: 0, cgst: gstAmount / 2, sgst: gstAmount / 2, total: amount + gstAmount };
}

const STATE_CODES = {
    1: 'Jammu & Kashmir', 2: 'Himachal Pradesh', 3: 'Punjab', 4: 'Chandigarh',
    5: 'Uttarakhand', 6: 'Haryana', 7: 'Delhi', 8: 'Rajasthan', 9: 'Uttar Pradesh',
    10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland', 14: 'Manipur',
    15: 'Mizoram', 16: 'Tripura', 17: 'Meghalaya', 18: 'Assam', 19: 'West Bengal',
    20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh', 23: 'Madhya Pradesh',
    24: 'Gujarat', 26: 'Dadra & Nagar Haveli and Daman & Diu', 27: 'Maharashtra',
    28: 'Andhra Pradesh', 29: 'Karnataka', 30: 'Goa', 31: 'Lakshadweep',
    32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry', 35: 'Andaman & Nicobar Islands',
    36: 'Telangana', 37: 'Andhra Pradesh (New)',
};

module.exports = { verifyGSTIN, fileGSTReturn, fetchITC, computeGST, STATE_CODES };
