'use strict';

/**
 * Responsive, inline-styled HTML & plain-text email templates for 6-digit OTP
 * verification matching CompanyStory's deep navy / indigo / teal identity.
 */
function buildOtpEmailContent({
  otp,
  appName = 'CompanyStory',
  recipientName = '',
  expiryMinutes = 5,
}) {
  const safeName =
    typeof recipientName === 'string' && recipientName.trim()
      ? recipientName.trim().replace(/[<>&"']/g, '')
      : 'there';

  const spacedOtp = String(otp).split('').join(' ');

  const subject = `${otp} is your ${appName} verification code`;

  const text = [
    `Hello ${safeName},`,
    '',
    `Your ${appName} email verification code is: ${otp}`,
    '',
    `This code expires in ${expiryMinutes} minutes.`,
    'If you did not create an account, you can safely ignore this email.',
    '',
    'For your security, never share this code with anyone.',
    '',
    `— ${appName} Team`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${appName} Verification Code</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Inter,Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 24px -12px rgba(15,29,61,0.12);">
            <!-- Accent bar -->
            <tr>
              <td style="height:4px;background:linear-gradient(90deg,#0f1d3d 0%,#4f46e5 55%,#0d9488 100%);font-size:0;line-height:0;">&nbsp;</td>
            </tr>

            <!-- Header -->
            <tr>
              <td style="background-color:#0f1d3d;padding:28px 32px;text-align:left;">
                <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">${appName}</div>
                <div style="margin-top:4px;font-size:12px;color:#c7d2fe;">Tarangini Packaging Private Limited &bull; Email Verification</div>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 12px;font-size:15px;font-weight:600;color:#0f1d3d;">Hello ${safeName},</p>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
                  Use the 6-digit verification code below to verify your email address and activate your <strong>${appName}</strong> account.
                </p>

                <!-- OTP Box -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px;">
                  <tr>
                    <td align="center" style="background-color:#f8fafc;border:1px solid #c7d2fe;border-radius:12px;padding:20px 16px;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#4f46e5;margin-bottom:8px;">Verification Code</div>
                      <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:800;letter-spacing:0.22em;color:#0f1d3d;line-height:1.2;">${spacedOtp}</div>
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;background-color:#fffbeb;border:1px solid #fde68a;border-radius:10px;">
                  <tr>
                    <td style="padding:12px 16px;font-size:12px;line-height:1.5;color:#92400e;">
                      <strong>Expires in ${expiryMinutes} minutes.</strong> This code can only be used once and will become invalid after ${expiryMinutes} minutes or multiple incorrect attempts.
                    </td>
                  </tr>
                </table>

                <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                  For your security, never share this code with anyone. If you did not request this verification code, you can safely ignore this message.
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="border-top:1px solid #e2e8f0;background-color:#f8fafc;padding:18px 32px;text-align:center;font-size:11px;color:#94a3b8;">
                This is an automated security email from ${appName}. Please do not reply.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

module.exports = { buildOtpEmailContent };
