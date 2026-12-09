const express = require('express');
const {
  verifyRegistrationOtp,
} = require('../controllers/otpController');

const router = express.Router();

router.post('/verify', verifyRegistrationOtp);

module.exports = router;
