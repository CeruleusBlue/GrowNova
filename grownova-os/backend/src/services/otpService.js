const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query } = require('../config/db');
const logger = require('../config/logger');

const OTP_EXPIRY_MINUTES = 10;
const OTP_LENGTH = 6;

function generateOTP() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendPhoneOTP(phone, otp) {
    const provider = process.env.SMS_PROVIDER || 'mock';

    if (provider === 'mock') {
        logger.info(`🔐 [MOCK OTP] Phone: ${phone} | OTP: ${otp}`);
        return true;
    }

    if (provider === 'twilio') {
        const twilio = require('twilio')(
            process.env.TWILIO_ACCOUNT_SID,
            process.env.TWILIO_AUTH_TOKEN
        );
        await twilio.messages.create({
            body: `Your GrowNova OTP is: ${otp}. Valid for ${OTP_EXPIRY_MINUTES} mins. Do not share with anyone.`,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: `+91${phone}`,
        });
        return true;
    }

    if (provider === 'msg91') {
        const axios = require('axios');
        await axios.post('https://api.msg91.com/api/v5/otp', {
            mobile: `91${phone}`,
            template_id: process.env.MSG91_TEMPLATE_ID,
            otp,
        }, {
            headers: { authkey: process.env.MSG91_AUTH_KEY },
        });
        return true;
    }

    throw new Error(`Unknown SMS provider: ${provider}`);
}

async function sendEmailOTP(email, otp) {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT) || 587,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });

    if (process.env.NODE_ENV === 'development' || process.env.SMS_PROVIDER === 'mock') {
        logger.info(`📧 [MOCK EMAIL OTP] Email: ${email} | OTP: ${otp}`);
        return true;
    }

    await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject: 'GrowNova OS — Email Verification',
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;padding:20px;border:1px solid #eee;border-radius:8px">
        <h2 style="color:#1a1a2e">GrowNova OS</h2>
        <p>Your verification code is:</p>
        <div style="font-size:32px;font-weight:bold;color:#6c63ff;letter-spacing:8px;padding:16px 0">${otp}</div>
        <p style="color:#888;font-size:12px">Valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share this code.</p>
      </div>
    `,
    });
    return true;
}

async function createOTP(identifier, purpose) {
    const otp = generateOTP();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // Invalidate previous OTPs for same identifier + purpose
    await query(
        `UPDATE otp_verifications SET is_used = TRUE 
     WHERE identifier = $1 AND purpose = $2 AND is_used = FALSE`,
        [identifier, purpose]
    );

    await query(
        `INSERT INTO otp_verifications (identifier, otp_hash, purpose, expires_at)
     VALUES ($1, $2, $3, $4)`,
        [identifier, otpHash, purpose, expiresAt]
    );

    return otp;
}

async function verifyOTP(identifier, otp, purpose) {
    const { rows } = await query(
        `SELECT * FROM otp_verifications
     WHERE identifier = $1 AND purpose = $2 AND is_used = FALSE AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
        [identifier, purpose]
    );

    if (!rows.length) return false;

    const record = rows[0];
    const isValid = await bcrypt.compare(otp, record.otp_hash);

    if (isValid) {
        await query('UPDATE otp_verifications SET is_used = TRUE WHERE id = $1', [record.id]);
    }

    return isValid;
}

module.exports = { createOTP, verifyOTP, sendPhoneOTP, sendEmailOTP };
