const nodemailer = require('nodemailer');

function createTransporter() {
  const required = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM'];
  const missing = required.filter(key => !process.env[key]);
  if (missing.length) {
    const error = new Error(`Email delivery is not configured. Missing: ${missing.join(', ')}`);
    error.code = 'SMTP_CONFIG_MISSING';
    throw error;
  }

  const port = Number(process.env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    const error = new Error('SMTP_PORT must be a valid port number.');
    error.code = 'SMTP_CONFIG_INVALID';
    throw error;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
}

const emailTemplates = {
  registration: {
    subject: 'FinConnect - Registration Verification OTP',
    heading: 'FinConnect Registration Verification',
    description: 'Your registration verification OTP is:',
  },

  password_reset: {
    subject: 'FinConnect - Password Reset OTP',
    heading: 'FinConnect Password Reset',
    description: 'Your password reset OTP is:',
  },

  email_change: {
    subject: 'FinConnect - Email Change Verification OTP',
    heading: 'FinConnect Email Change Verification',
    description: 'Your email change verification OTP is:',
  },

};

async function sendOtpEmail(email, otp, purpose = 'registration') {
  const template = emailTemplates[purpose];

  if (!template) {
    throw new Error('Invalid email verification purpose.');
  }

  if (!/^\d{6}$/.test(otp)) {
    throw new Error('Invalid OTP format.');
  }

  const transporter = createTransporter();
  const delivery = await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: template.subject,

    text: `
${template.heading}

${template.description}

${otp}

This OTP expires in 5 minutes.

Do not share this code with anyone.
If you did not request this verification, please ignore this email.
    `,

    html: `
      <div style="font-family:Arial,sans-serif;padding:24px;background:#f5f7fb;">
        <div style="max-width:480px;margin:auto;background:#ffffff;padding:28px;border-radius:12px;">
          <h2>${template.heading}</h2>

          <p>${template.description}</p>

          <h1 style="letter-spacing:8px;text-align:center;">
            ${otp}
          </h1>

          <p>This OTP expires in 5 minutes.</p>

          <p style="color:#666;font-size:13px;">
            Do not share this code with anyone.
          </p>

          <p style="color:#666;font-size:13px;">
            If you did not request this verification, please ignore this email.
          </p>
        </div>
      </div>
    `,
  });

  const accepted = Array.isArray(delivery.accepted)
    ? delivery.accepted.map(address => String(address).toLowerCase())
    : [];
  if (!accepted.includes(email.trim().toLowerCase())) {
    const error = new Error('SMTP server did not accept the verification email recipient.');
    error.code = 'SMTP_RECIPIENT_REJECTED';
    throw error;
  }

  return { accepted: true, messageId: delivery.messageId };
}

module.exports = {
  sendOtpEmail,
};
