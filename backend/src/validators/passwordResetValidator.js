const { z } = require('zod');

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254).transform(
    (value) => value.toLowerCase()
  ),
});

const verifyResetOtpSchema = z.object({
  email: z.string().trim().email().max(254).transform(
    (value) => value.toLowerCase()
  ),
  otp: z.string().regex(/^\d{6}$/, 'OTP must contain exactly 6 digits.'),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(12).max(128),
});

module.exports = {
  forgotPasswordSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
};
