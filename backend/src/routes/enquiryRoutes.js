const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listEnquiries,
  createEnquiry,
  getEnquiry,
  updateEnquiry,
  submitEnquiry,
  addReply,
  sendMobileOtp,
  verifyMobileOtp,
  resendMobileOtp,
} = require('../controllers/enquiryController');

const router = express.Router();
router.use(requireAuth);
router.get('/', listEnquiries);
router.post('/', createEnquiry);
router.get('/:id', getEnquiry);
router.patch('/:id', updateEnquiry);
router.post('/:id/submit', submitEnquiry);
router.post('/:id/replies', addReply);
router.post('/:id/send-otp', sendMobileOtp);
router.post('/:id/verify-otp', verifyMobileOtp);
router.post('/:id/resend-otp', resendMobileOtp);

module.exports = router;
