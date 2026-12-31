'use strict';

const nodemailer = require('nodemailer');
const { buildOtpEmailContent } = require('./emailTemplate');

/**
 * Sends a 6-digit OTP email via SMTP (Gmail App Password or any SMTP relay).
 * Credentials are read strictly on the backend from environment variables / secrets.
 * Never logs or exposes the OTP code.
 */
async function sendOtpEmail({
  to,
  otp,
  recipientName = '',
  expiryMinutes = 5,
  smtpConfig,
}) {
  const host = smtpConfig?.host || process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(smtpConfig?.port || process.env.SMTP_PORT || 465);
  const user = smtpConfig?.user || process.env.SMTP_USER;
  const pass = smtpConfig?.pass || process.env.SMTP_PASS;
  const appName = smtpConfig?.appName || process.env.APP_NAME || 'CompanyStory';
  const from =
    smtpConfig?.from || process.env.SMTP_FROM || (user ? `${appName} <${user}>` : '');

  if (!user || !pass) {
    const err = new Error(
      'Email service is not configured on the backend. Set SMTP_USER and SMTP_PASS.'
    );
    err.code = 'SMTP_NOT_CONFIGURED';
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
