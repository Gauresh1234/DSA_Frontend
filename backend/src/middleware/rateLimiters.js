const rateLimit = require('express-rate-limit');

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

function createRateLimiter({
  limit,
  windowMs = FIFTEEN_MINUTES_MS,
  message = 'Too many requests, please wait a few minutes.',
}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      message,
    },
  });
}

module.exports = {
  FIFTEEN_MINUTES_MS,
  createRateLimiter,
};
