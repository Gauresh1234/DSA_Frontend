const express = require('express');
const { createRateLimiter } = require('../middleware/rateLimiters');
const { register } = require('../controllers/registrationController');

function createRegistrationRouter() {
  const router = express.Router();

  const registrationLimiter = createRateLimiter({
    limit: 10,
    message: 'Too many requests, please wait a few minutes.',
  });

  router.post('/', registrationLimiter, register);

  return router;
}

const router = createRegistrationRouter();
router.createRegistrationRouter = createRegistrationRouter;

module.exports = router;
