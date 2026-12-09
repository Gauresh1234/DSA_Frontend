const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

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

  await transporter.sendMail({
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
}

module.exports = {
  sendOtpEmail,
};
