const svgCaptcha = require('svg-captcha');
const crypto = require('crypto');

const captchaStore = new Map();

function generateCaptcha() {
  const captcha = svgCaptcha.create({
    size: 6,
    ignoreChars: '0o1il',
    noise: 2,
    color: true,
    background: '#f4f6f9',
    width: 180,
    height: 60,
    fontSize: 48,
  });

  const captchaId = crypto.randomUUID();
  const captchaAnswer = captcha.text.toUpperCase();

  captchaStore.set(captchaId, {
    answer: captchaAnswer,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  return {
    captchaId,
    image: captcha.data,
  };
}

function verifyCaptcha(captchaId, answer) {
  const storedCaptcha = captchaStore.get(captchaId);

  if (!storedCaptcha) {
    return false;
  }

  // CAPTCHA is single-use, even when an answer is incorrect.
  captchaStore.delete(captchaId);

  if (Date.now() > storedCaptcha.expiresAt) {
    return false;
  }

  return (
    typeof answer === 'string' &&
    answer.trim().toUpperCase() === storedCaptcha.answer
  );
}

// Remove expired CAPTCHA entries periodically.
setInterval(() => {
  const now = Date.now();

  for (const [id, captcha] of captchaStore.entries()) {
    if (now > captcha.expiresAt) {
      captchaStore.delete(id);
    }
  }
}, 60 * 1000).unref();

module.exports = {
  generateCaptcha,
  verifyCaptcha,
};
