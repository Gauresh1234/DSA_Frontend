const { z } = require('zod');
const { generateOtp, verifyOtp } = require('../services/otpService');
const { sendOtpEmail } = require('../services/emailService');
const { Customer, CustomerOtp } = require('../models');

async function resendRegistrationOtp(req, res) {
  const schema = z.object({
    customerId: z.coerce.number().int().positive(),
    email: z.string().trim().email().max(254),
  });
  const validation = schema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ success: false, message: 'Enter the email address used to register.' });
  }

  const { customerId, email } = validation.data;
  try {
    const customer = await Customer.findOne({
      where: { id: customerId, email: email.toLowerCase(), status: 'pending' },
    });
    if (!customer) {
      return res.status(400).json({ success: false, message: 'Pending registration not found. Start registration again or contact support.' });
    }

    const previousOtp = await CustomerOtp.findOne({
      where: { customerId, channel: 'email', purpose: 'registration' },
      order: [['createdAt', 'DESC']],
    });
    if (previousOtp && Date.now() - new Date(previousOtp.sentAt).getTime() < 60_000) {
      return res.status(429).json({ success: false, message: 'Please wait one minute before requesting another code.' });
    }

    const otpResult = await generateOtp(customerId, 'email', customer.email);
    await sendOtpEmail(customer.email, otpResult.otp);
    return res.json({ success: true, message: 'A new verification code was sent to your email.' });
  } catch (error) {
    console.error('Registration OTP resend failed:', error.message);
    const message = error.code === 'SMTP_CONFIG_MISSING' || error.code === 'SMTP_CONFIG_INVALID'
      ? 'Email delivery is not configured yet. Set the SMTP settings in backend/.env and restart the backend.'
      : 'The verification email could not be sent. Check the SMTP settings and try again.';
    return res.status(502).json({ success: false, message });
  }
}

async function verifyRegistrationOtp(req, res) {
  try {
    const schema = z.object({
      customerId: z.coerce.number().int().positive(),
      otp: z.string().regex(/^\d{6}$/),
    });

    const validation = schema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid six-digit OTP.',
      });
    }

    const { customerId, otp } = validation.data;

    const customer = await Customer.findByPk(customerId);

    if (!customer || customer.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Customer registration could not be verified.',
      });
    }

    const result = await verifyOtp(customerId, 'email', otp);

    if (!result.success) {
      return res.status(400).json(result);
    }

    await customer.update({ status: 'active' });

    return res.status(200).json({
      success: true,
      message: 'Email verified. Your FinConnect account is now active.',
    });

  } catch (error) {
    console.error('OTP verification error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify OTP. Please try again.',
    });
  }
}

module.exports = { verifyRegistrationOtp, resendRegistrationOtp };
