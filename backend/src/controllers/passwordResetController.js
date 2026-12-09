const {
  forgotPasswordSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
} = require('../validators/passwordResetValidator');

const {
  requestPasswordReset,
  verifyPasswordResetOtp,
  updatePassword,
} = require('../services/passwordResetService');

const { generateOtp } = require('../services/otpService');
const { sendOtpEmail } = require('../services/emailService');

const GENERIC_RESPONSE = {
  success: true,
  message: 'If an eligible account exists, a verification code will be sent to its registered email address.',
};

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

async function forgotPassword(req, res) {
  const validation = forgotPasswordSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.',
    });
  }

  try {
    const customer = await requestPasswordReset(validation.data.email);

    if (customer) {
      try {
        const otpResult = await generateOtp(
          customer.customerId,
          'email',
          customer.email,
          'password_reset'
        );

        await sendOtpEmail(
          customer.email,
          otpResult.otp,
          'password_reset'
        );
      } catch (emailError) {
        console.error('Password-reset email delivery failed:', emailError.message);
      }
    }

    return res.status(200).json(GENERIC_RESPONSE);
  } catch (error) {
    console.error('Forgot-password error:', error.message);
    return res.status(200).json(GENERIC_RESPONSE);
  }
}

async function verifyResetOtp(req, res) {
  const validation = verifyResetOtpSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: 'Invalid or expired verification code.',
    });
  }

  try {
    const result = await verifyPasswordResetOtp(
      validation.data.email,
      validation.data.otp
    );

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code.',
      });
    }

    await regenerateSession(req);

    req.session.passwordResetGrant = {
      customerId: result.customerId,
      otpRecordId: result.otpRecordId,
      expiresAt: new Date(result.expiresAt).toISOString(),
    };

    await saveSession(req);

    return res.status(200).json({
      success: true,
      message: 'Verification successful. You may now reset your password.',
    });
  } catch (error) {
    console.error('Password-reset OTP verification error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify the code. Please try again.',
    });
  }
}

async function resetPassword(req, res) {
  const validation = resetPasswordSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: 'Password must contain between 12 and 128 characters.',
    });
  }

  const grant = req.session && req.session.passwordResetGrant;

  if (
    !grant ||
    !grant.customerId ||
    !grant.otpRecordId ||
    !grant.expiresAt ||
    new Date(grant.expiresAt).getTime() <= Date.now()
  ) {
    return res.status(401).json({
      success: false,
      message: 'Password-reset authorization is missing or expired. Please verify your code again.',
    });
  }

  try {
    await updatePassword(
      grant.customerId,
      grant.otpRecordId,
      validation.data.newPassword
    );

    req.session.destroy((error) => {
      if (error) {
        console.error('Password-reset session destruction failed:', error.message);
      }

      res.clearCookie('finconnect.sid', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      });

      return res.status(200).json({
        success: true,
        message: 'Password changed successfully. Please log in using your new password.',
      });
    });
  } catch (error) {
    console.error('Password-reset error:', error.message);

    return res.status(400).json({
      success: false,
      message: 'Password reset could not be completed. Please verify your code again.',
    });
  }
}

module.exports = {
  forgotPassword,
  verifyResetOtp,
  resetPassword,
};
