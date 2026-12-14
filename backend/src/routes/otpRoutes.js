const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  verifyRegistrationOtp,
  resendRegistrationOtp,
} = require('../controllers/otpController');

const router = express.Router();

router.post('/verify', verifyRegistrationOtp);
router.post('/resend-registration', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many code requests. Please wait and try again later.' },
}), resendRegistrationOtp);

module.exports = router;
