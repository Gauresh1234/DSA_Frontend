const { z } = require('zod');
const { verifyOtp } = require('../services/otpService');
const { Customer } = require('../models');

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

module.exports = { verifyRegistrationOtp };
