require('dotenv').config();

const { sendOtpEmail } = require('./src/services/emailService');

async function testEmail() {
  try {
    await sendOtpEmail(
      process.env.SMTP_USER,
      '482913'
    );

    console.log('SUCCESS: Test OTP email sent!');
  } catch (error) {
    console.error('EMAIL ERROR:', error.message);
  }
}

testEmail();
