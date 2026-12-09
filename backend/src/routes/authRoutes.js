const express = require('express');

const rateLimit = require('express-rate-limit');

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password-reset attempts. Please try again later.',
  },
});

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

const router = express.Router();

// Customer login
router.post('/login', login);

// Password reset
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/verify-reset-otp', passwordResetLimiter, verifyResetOtp);
router.post('/reset-password', passwordResetLimiter, resetPassword);

// Get logged-in customer profile
router.get('/me', requireAuth, getMe);

// Customer logout
router.post('/logout', requireAuth, logout);

module.exports = router;
