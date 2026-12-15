const express = require('express');
const { createRateLimiter } = require('../middleware/rateLimiters');
const {
  verifyRegistrationOtp,
  resendRegistrationOtp,
} = require('../controllers/otpController');

function createOtpRouter() {
  const router = express.Router();

  const verifyOtpLimiter = createRateLimiter({
    limit: 10,
    message: 'Too many requests, please wait a few minutes.',
  });

  const resendOtpLimiter = createRateLimiter({
    limit: 5,
    message: 'Too many requests, please wait a few minutes.',
  });

  router.post('/verify', verifyOtpLimiter, verifyRegistrationOtp);
  router.post('/resend-registration', resendOtpLimiter, resendRegistrationOtp);

  return router;
}

const router = createOtpRouter();
router.createOtpRouter = createOtpRouter;

module.exports = router;
