const { registrationSchema } = require('../validators/registrationValidator');

const { verifyCaptcha } = require('../services/captchaService');
const { registerCustomer } = require('../services/registrationService');
const { generateOtp } = require('../services/otpService');
const { sendOtpEmail } = require('../services/emailService');
const { Customer } = require('../models');

async function register(req, res) {
  try {
    // Validate registration details
    const validation = registrationSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please check the registration details.',
        errors: validation.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const data = validation.data;

    // Verify CAPTCHA
    const captchaValid = verifyCaptcha(
      data.captchaId,
      data.captchaAnswer
    );

    if (!captchaValid) {
      return res.status(400).json({
        success: false,
        message: 'CAPTCHA is incorrect or expired. Please try again.',
      });
    }

    // Register customer
    const result = await registerCustomer(data);

    // Generate email OTP
    const otpResult = await generateOtp(
      result.customerId,
      'email',
      data.email
    );

    // Send OTP to customer's email
    try {
      await sendOtpEmail(data.email, otpResult.otp);
    } catch (emailError) {
      console.error('OTP email delivery failed:', emailError.message);

      return res.status(502).json({
        success: false,
        customerId: result.customerId,
        message: emailError.code === 'SMTP_CONFIG_MISSING' || emailError.code === 'SMTP_CONFIG_INVALID'
          ? 'Your account was saved, but email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM in backend/.env, restart the backend, then resend the verification code.'
          : 'Your account was saved, but the verification email could not be sent. Check the SMTP settings and resend the code.',
      });
    }

    return res.status(201).json({
      success: true,
      customerId: result.customerId,
      message: 'Registration successful. Your email provider accepted the verification message. Check your inbox and spam folder; you can resend the code if it does not arrive.',
      otpExpiresIn: 300,
    });

  } catch (error) {
    console.error('Registration error:', error.message);

    if (/already registered/i.test(error.message || '')) {
      const pendingCustomer = await Customer.findOne({
        where: {
          email: String(req.body.email || '').trim().toLowerCase(),
          status: 'pending',
        },
      });
      if (pendingCustomer) {
        return res.status(200).json({
          success: true,
          customerId: pendingCustomer.id,
          pendingRegistration: true,
          message: 'A pending registration already exists for this email. Continue to verification and resend the code if needed.',
        });
      }
    }

    if (
      error.name === 'SequelizeUniqueConstraintError' ||
      error.name === 'SequelizeValidationError'
    ) {
      return res.status(409).json({
        success: false,
        message: 'Some registration details are already registered or invalid.',
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message || 'Registration could not be completed.',
    });
  }
}

module.exports = { register };
