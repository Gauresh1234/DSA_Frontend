const express = require('express');
const router = express.Router();

const {
  generateCaptcha,
  verifyCaptcha,
} = require('../services/captchaService');

// Generate CAPTCHA
router.get('/generate', (req, res) => {
  try {
    const captcha = generateCaptcha();

    res.status(200).json({
      success: true,
      captchaId: captcha.captchaId,
      image: captcha.image,
    });
  } catch (error) {
    console.error('CAPTCHA generation error:', error.message);

    res.status(500).json({
      success: false,
      message: 'Unable to generate CAPTCHA.',
    });
  }
});

// Verify CAPTCHA
router.post('/verify', (req, res) => {
  const { captchaId, answer } = req.body;

  if (
    typeof captchaId !== 'string' ||
    typeof answer !== 'string' ||
    captchaId.length > 100 ||
    answer.length > 20
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid CAPTCHA request.',
    });
  }

  const isValid = verifyCaptcha(captchaId, answer);

  return res.status(200).json({
    success: true,
    verified: isValid,
    message: isValid
      ? 'CAPTCHA verified successfully.'
      : 'Incorrect or expired CAPTCHA. Please refresh.',
  });
});

module.exports = router;
