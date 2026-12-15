const express = require('express');
const { createRateLimiter } = require('../middleware/rateLimiters');

const {
  login,
  getMe,
  logout,
} = require('../controllers/authController');

const {
  forgotPassword,
  verifyResetOtp,
  resetPassword,
} = require('../controllers/passwordResetController');

const { requireAuth } = require('../middleware/authMiddleware');

function createAuthRouter() {
  const router = express.Router();

  const loginLimiter = createRateLimiter({
    limit: 10,
    message: 'Too many login attempts. Please wait a few minutes and try again.',
  });

  const forgotPasswordLimiter = createRateLimiter({
    limit: 5,
    message: 'Too many requests, please wait a few minutes.',
  });

  const verifyResetOtpLimiter = createRateLimiter({
    limit: 10,
    message: 'Too many requests, please wait a few minutes.',
  });

  const resetPasswordLimiter = createRateLimiter({
    limit: 10,
    message: 'Too many requests, please wait a few minutes.',
  });

  // Customer login
  router.post('/login', loginLimiter, login);

  // Password reset
  router.post('/forgot-password', forgotPasswordLimiter, forgotPassword);
  router.post('/verify-reset-otp', verifyResetOtpLimiter, verifyResetOtp);
  router.post('/reset-password', resetPasswordLimiter, resetPassword);

  // Get logged-in customer profile
  router.get('/me', requireAuth, getMe);

  // Customer logout
  router.post('/logout', requireAuth, logout);

  return router;
}

const router = createAuthRouter();
router.createAuthRouter = createAuthRouter;

module.exports = router;
