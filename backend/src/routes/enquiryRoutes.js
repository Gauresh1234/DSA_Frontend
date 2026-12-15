const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimiters');
const {
  listEnquiries,
  createEnquiry,
  getEnquiry,
  updateEnquiry,
  submitEnquiry,
  addDocuments,
  addReply,
  sendMobileOtp,
  verifyMobileOtp,
  resendMobileOtp,
} = require('../controllers/enquiryController');

function createEnquiryRouter() {
  const router = express.Router();

  const sendOtpLimiter = createRateLimiter({
    limit: 5,
    message: 'Too many requests, please wait a few minutes.',
  });

  const verifyOtpLimiter = createRateLimiter({
    limit: 10,
    message: 'Too many requests, please wait a few minutes.',
  });

  const resendOtpLimiter = createRateLimiter({
    limit: 5,
    message: 'Too many requests, please wait a few minutes.',
  });

  router.use(requireAuth);
  router.get('/', listEnquiries);
  router.post('/', createEnquiry);
  router.get('/:id', getEnquiry);
  router.patch('/:id', updateEnquiry);
  router.post('/:id/submit', submitEnquiry);
  router.post('/:id/documents', addDocuments);
  router.post('/:id/replies', addReply);
  router.post('/:id/send-otp', sendOtpLimiter, sendMobileOtp);
  router.post('/:id/verify-otp', verifyOtpLimiter, verifyMobileOtp);
  router.post('/:id/resend-otp', resendOtpLimiter, resendMobileOtp);

  return router;
}

const router = createEnquiryRouter();
router.createEnquiryRouter = createEnquiryRouter;

module.exports = router;
