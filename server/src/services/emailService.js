'use strict';

const nodemailer = require('nodemailer');
const { buildOtpEmailContent } = require('../utils/emailTemplate');

/**
 * Sends a 6-digit OTP email through Gmail SMTP (or any configured SMTP relay).
 * Credentials remain strictly on the backend. Never logs the OTP code.
 */
async function sendOtpEmail({ to, otp, recipientName = '', expiryMinutes = 5 }) {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const appName = process.env.APP_NAME || 'CompanyStory';
  const from = process.env.SMTP_FROM || (user ? `${appName} <${user}>` : '');

  if (!user || !pass) {
    const err = new Error(
      'Gmail SMTP is not configured. Set SMTP_USER and SMTP_PASS in server/.env.'
    );
    err.statusCode = 500;
    throw err;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const { subject, text, html } = buildOtpEmailContent({
    otp,
    appName,
    recipientName,
    expiryMinutes,
  });

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}

module.exports = { sendOtpEmail };
