const nodemailer = require('nodemailer');
const SOKOLINK_LOGO_URL = 'https://soko-link-nine.vercel.app/favicon.svg';

let cachedTransporter;
let cachedTransportKey;

const getBrevoConfig = () => {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() ||
    process.env.EMAIL_SMTP_USER?.trim() ||
    process.env.EMAIL_USER?.trim();
  const replyTo = process.env.EMAIL_REPLY_TO?.trim() || from;

  if (!apiKey) {
    return null;
  }

  if (!from) {
    throw new Error('Configure EMAIL_FROM (or EMAIL_USER) when using BREVO_API_KEY');
  }

  return { apiKey, from, replyTo };
};

const getEmailConfig = () => {
  const user = process.env.EMAIL_SMTP_USER?.trim() || process.env.EMAIL_USER?.trim();
  const pass = (
    process.env.EMAIL_SMTP_PASSWORD ||
    process.env.EMAIL_APP_PASSWORD ||
    process.env.EMAIL_APP_PASS
  )?.replace(/\s+/g, '');
  const host = process.env.EMAIL_SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.EMAIL_SMTP_PORT || (host === 'smtp.gmail.com' ? 465 : 587));
  const secureSetting = process.env.EMAIL_SMTP_SECURE?.trim().toLowerCase();
  const secure = secureSetting ? secureSetting === 'true' : port === 465;
  const from = process.env.EMAIL_FROM?.trim() || process.env.EMAIL_USER?.trim() || user;
  const replyTo = process.env.EMAIL_REPLY_TO?.trim() || from;

  if (!user || !pass || !from) {
    throw new Error('Configure BREVO_API_KEY and EMAIL_FROM, or set SMTP credentials');
  }

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('EMAIL_SMTP_HOST and a valid EMAIL_SMTP_PORT must be configured');
  }

  if (secureSetting && !['true', 'false'].includes(secureSetting)) {
    throw new Error('EMAIL_SMTP_SECURE must be true or false');
  }

  return { user, pass, host, port, secure, from, replyTo };
};

const getEmailTransporter = ({ user, pass, host, port, secure }) => {
  const transportKey = JSON.stringify([user, pass, host, port, secure]);
  if (cachedTransporter && cachedTransportKey === transportKey) {
    return cachedTransporter;
  }

  cachedTransportKey = transportKey;
  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    pool: true,
    maxConnections: 3,
    auth: {
      user,
      pass,
    },
  });

  return cachedTransporter;
};

const sendViaBrevo = async (brevoConfig, { to, subject, text, html }) => {
  const payload = {
    sender: { name: 'SokoLink', email: brevoConfig.from },
    to: [{ email: to }],
    subject,
    textContent: text,
    htmlContent: html,
  };

  if (brevoConfig.replyTo) {
    payload.replyTo = { email: brevoConfig.replyTo };
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': brevoConfig.apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
  }
};

const deliverEmail = async ({ to, subject, text, html, headers }) => {
  const brevoConfig = getBrevoConfig();
  if (brevoConfig) {
    await sendViaBrevo(brevoConfig, { to, subject, text, html });
    return;
  }

  const mailConfig = getEmailConfig();
  const transporter = getEmailTransporter(mailConfig);
  const info = await transporter.sendMail({
    from: `"SokoLink" <${mailConfig.from}>`,
    to,
    replyTo: mailConfig.replyTo,
    subject,
    headers,
    text,
    html,
  });

  const accepted =
    Array.isArray(info.accepted) &&
    info.accepted.some((address) => String(address).toLowerCase() === to.toLowerCase());

  if (!accepted) {
    throw new Error('Email provider did not accept the recipient');
  }
};

const sendOTPEmail = async (email, otp) => {
  const recipient = String(email || '').trim();

  if (!recipient) {
    throw new Error('Recipient email address is required');
  }

  try {
    await deliverEmail({
      to: recipient,
      ...createOTPEmailContent(otp),
    });
  } catch (error) {
    console.error('Error sending OTP email:', error);
    throw error;
  }
};

const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character]);

const createOTPEmailContent = (otp, {
  expiresInMinutes = 10,
  subject = 'Your SokoLink verification code',
  heading = 'Verification code',
  instruction = 'Enter the code below to finish verifying your SokoLink account.',
  codeLabel = 'verification code',
} = {}) => {
  const safeOtp = String(otp || '').trim();
  if (!safeOtp) {
    throw new Error('OTP code is required');
  }

  const escapedOtp = escapeHtml(safeOtp);

  return {
    subject,
    headers: {
      'Auto-Submitted': 'auto-generated',
      'X-Auto-Response-Suppress': 'OOF, AutoReply',
    },
    text: [
      'Hello,',
      '',
      `Your SokoLink ${codeLabel} is: ${safeOtp}`,
      `${instruction} It expires in ${expiresInMinutes} minutes.`,
      '',
      'If you did not request this code, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="margin:0;padding:24px 16px;background-color:#f5f3ef;font-family:Arial,Helvetica,sans-serif;color:#1c1917;">
        <div style="max-width:480px;margin:0 auto;background-color:#ffffff;border:1px solid #e7e5e4;border-radius:12px;padding:28px 24px;">
          <table role="presentation" style="margin:0 0 16px;border-collapse:collapse;">
            <tr>
              <td style="padding-right:10px;vertical-align:middle;">
                <img src="${SOKOLINK_LOGO_URL}" alt="SokoLink" width="42" height="42" style="display:block;width:42px;height:42px;border:0;">
              </td>
              <td style="vertical-align:middle;font-size:20px;font-weight:700;color:#1c1917;">
                Soko<span style="color:#ff6b00;">Link</span>
              </td>
            </tr>
          </table>
          <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#1c1917;">${heading}</h1>
          <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#44403c;">
            ${instruction} It expires in ${expiresInMinutes} minutes.
          </p>
          <div style="margin:0 0 18px;padding:14px 20px;background-color:#f5f3ef;border:1px solid #d6d3d1;border-radius:8px;display:inline-block;font-size:28px;font-weight:700;letter-spacing:6px;color:#1c1917;">
            ${escapedOtp}
          </div>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#78716c;">
            If you did not request this code, you can safely ignore this email.
          </p>
        </div>
      </div>
    `,
  };
};

const sendPurchaseReceipt = async (email, purchase) => {
  const recipient = String(email || '').trim();
  if (!recipient) {
    throw new Error('Receipt recipient email address is required');
  }

  const productName = String(purchase.productName || 'SokoLink purchase');
  const receiptNumber = String(purchase.mpesaReceiptNumber || 'Not provided');
  const amount = `KES ${Number(purchase.amount).toLocaleString()}`;
  const purchasedAt = new Date(purchase.transactionDate || purchase.createdAt).toLocaleString();

  try {
    await deliverEmail({
      to: recipient,
      subject: 'Your SokoLink payment receipt',
      text: [
        'Thank you for shopping with SokoLink.',
        '',
        `Item: ${productName}`,
        `Amount paid: ${amount}`,
        `M-Pesa receipt: ${receiptNumber}`,
        `Date: ${purchasedAt}`,
        'Payment status: Completed',
      ].join('\n'),
      html: `
        <div style="margin:0;padding:24px 16px;background-color:#f5f3ef;font-family:Arial,Helvetica,sans-serif;color:#1c1917;">
          <div style="max-width:520px;margin:0 auto;background-color:#ffffff;border:1px solid #e7e5e4;border-radius:12px;padding:28px 24px;">
            <table role="presentation" style="margin:0 0 16px;border-collapse:collapse;">
              <tr>
                <td style="padding-right:10px;vertical-align:middle;">
                  <img src="${SOKOLINK_LOGO_URL}" alt="SokoLink" width="42" height="42" style="display:block;width:42px;height:42px;border:0;">
                </td>
                <td style="vertical-align:middle;font-size:20px;font-weight:700;color:#1c1917;">
                  Soko<span style="color:#ff6b00;">Link</span>
                </td>
              </tr>
            </table>
            <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#303b69;">Payment completed</h1>
            <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#44403c;">Thank you for shopping with SokoLink. This email confirms your completed payment.</p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;">
              <tr><td style="padding:9px 0;color:#78716c;">Item</td><td style="padding:9px 0;text-align:right;font-weight:700;">${escapeHtml(productName)}</td></tr>
              <tr><td style="padding:9px 0;color:#78716c;">Amount paid</td><td style="padding:9px 0;text-align:right;font-weight:700;">${escapeHtml(amount)}</td></tr>
              <tr><td style="padding:9px 0;color:#78716c;">M-Pesa receipt</td><td style="padding:9px 0;text-align:right;font-weight:700;">${escapeHtml(receiptNumber)}</td></tr>
              <tr><td style="padding:9px 0;color:#78716c;">Date</td><td style="padding:9px 0;text-align:right;">${escapeHtml(purchasedAt)}</td></tr>
              <tr><td style="padding:9px 0;color:#78716c;">Status</td><td style="padding:9px 0;text-align:right;color:#477754;font-weight:700;">Paid · Completed</td></tr>
            </table>
          </div>
        </div>
      `,
    });
  } catch (error) {
    console.error('Error sending purchase receipt:', error);
    throw error;
  }
};

module.exports = sendOTPEmail;
module.exports.createOTPEmailContent = createOTPEmailContent;
module.exports.sendPurchaseReceipt = sendPurchaseReceipt;