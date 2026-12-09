const { registrationSchema } = require('../validators/registrationValidator');

const { verifyCaptcha } = require('../services/captchaService');
const { registerCustomer } = require('../services/registrationService');
const { generateOtp } = require('../services/otpService');
const { sendOtpEmail } = require('../services/emailService');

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
        message: 'Registration was saved, but OTP delivery failed. Please request a new OTP.',
      });
    }

    return res.status(201).json({
      success: true,
      customerId: result.customerId,
      message: 'Registration successful. Please check your email for the verification OTP.',
      otpExpiresIn: 300,
    });

  } catch (error) {
    console.error('Registration error:', error.message);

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
