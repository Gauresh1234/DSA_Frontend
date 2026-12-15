const { randomBytes } = require('crypto');
const Enquiry = require('../models/Enquiry');
const { sendOtp, verifyOtp, resendOtp } = require('../services/smsService');

const MAX_STEP = 10;
const MAX_DOCUMENTS = 10;
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
const safeObject = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const publicEnquiry = enquiry => {
  const value = enquiry.toJSON();
  delete value.verificationOtpHash;
  delete value.verificationOtpExpiresAt;
  delete value.verificationOtpSentAt;
  delete value.verificationOtpAttempts;
  delete value.verificationOtpMobile;
  return value;
};

function decodedDataUrlBytes(dataUrl) {
  if (typeof dataUrl !== 'string') return 0;
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) return 0;
  const base64 = dataUrl.slice(commaIndex + 1);
  return Buffer.from(base64, 'base64').length;
}

function validSingleDocument(document) {
  return Boolean(
    document
    && typeof document.name === 'string'
    && document.name.trim().length > 0
    && document.name.length <= 255
    && typeof document.dataUrl === 'string'
    && document.dataUrl.length <= Math.ceil(MAX_DOCUMENT_BYTES * 4 / 3) + 100
    && /^data:(application\/pdf|image\/(png|jpeg|webp));base64,[A-Za-z0-9+/=]+$/.test(document.dataUrl)
    && Number.isFinite(Number(document.size))
    && Number(document.size) > 0
    && Number(document.size) <= MAX_DOCUMENT_BYTES
    && decodedDataUrlBytes(document.dataUrl) <= MAX_DOCUMENT_BYTES
  );
}

function validDocuments(value, existing = []) {
  if (!Array.isArray(value) || !Array.isArray(existing)) return false;
  if (existing.length + value.length > MAX_DOCUMENTS) return false;
  if (!value.every(validSingleDocument)) return false;

  const totalReportedBytes = [...existing, ...value].reduce(
    (sum, document) => sum + Number(document?.size || 0),
    0
  );
  if (totalReportedBytes > MAX_DOCUMENT_BYTES) return false;

  const totalDecodedBytes = [...existing, ...value].reduce(
    (sum, document) => sum + decodedDataUrlBytes(document?.dataUrl),
    0
  );
  return totalDecodedBytes <= MAX_DOCUMENT_BYTES;
}

function makeHistory(enquiry, action, detail) {
  const history = Array.isArray(enquiry.history) ? enquiry.history : [];
  return [...history, { action, detail, at: new Date().toISOString() }].slice(-100);
}

async function listEnquiries(req, res) {
  const enquiries = await Enquiry.findAll({
    where: { customerId: req.session.customerId },
    attributes: { exclude: ['documents'] },
    order: [['updatedAt', 'DESC']],
  });
  return res.json({ success: true, enquiries: enquiries.map(publicEnquiry) });
}

async function createEnquiry(req, res) {
  const formData = { ...safeObject(req.body.formData), phoneVerified: false };
  const documents = req.body.documents === undefined ? [] : req.body.documents;
  if (!validDocuments(documents)) {
    return res.status(400).json({ success: false, message: 'Upload up to 10 PDF, PNG, JPEG or WebP files with 5 MB total size or less.' });
  }
  const requestedStep = Number(req.body.currentStep) || 0;
  const enquiry = await Enquiry.create({
    customerId: req.session.customerId,
    enquiryCode: `FC-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`,
    product: String(formData.product || 'Home loan').slice(0, 80),
    currentStep: Math.max(0, Math.min(MAX_STEP, requestedStep)),
    formData,
    documents,
    replies: [],
    history: [{ action: 'created', detail: 'Enquiry started', at: new Date().toISOString() }],
  });
  return res.status(201).json({ success: true, enquiry: publicEnquiry(enquiry) });
}

async function findOwnedEnquiry(req, res) {
  const enquiry = await Enquiry.findOne({
    where: { id: req.params.id, customerId: req.session.customerId },
  });
  if (!enquiry) {
    res.status(404).json({ success: false, message: 'Enquiry not found.' });
    return null;
  }
  return enquiry;
}

async function getEnquiry(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (enquiry) res.json({ success: true, enquiry: publicEnquiry(enquiry) });
}

async function updateEnquiry(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (!enquiry) return;

  if (enquiry.status !== 'draft') {
    return res.status(409).json({
      success: false,
      message: 'Submitted enquiries cannot be edited. Contact your advisor to change submitted details.',
    });
  }

  const submittedFormData = safeObject(req.body.formData);
  const existingMobile = String(enquiry.formData?.mobile || '').replace(/\D/g, '');
  const updatedMobile = String(submittedFormData.mobile || '').replace(/\D/g, '');
  const mobileChanged = existingMobile !== updatedMobile;
  const formData = {
    ...submittedFormData,
    phoneVerified: !mobileChanged && enquiry.formData?.phoneVerified === true,
  };
  if (mobileChanged) {
    enquiry.verificationOtpExpiresAt = null;
    enquiry.verificationOtpMobile = null;
  }
  const nextStep = Math.max(0, Math.min(MAX_STEP, Number(req.body.currentStep) || 0));
  if (req.body.documents !== undefined && !validDocuments(req.body.documents)) {
    return res.status(400).json({ success: false, message: 'Upload up to 10 PDF, PNG, JPEG or WebP files with 5 MB total size or less.' });
  }
  const nextDocuments = req.body.documents === undefined ? enquiry.documents : req.body.documents;
  const stepChanged = nextStep !== enquiry.currentStep;
  enquiry.formData = formData;
  enquiry.product = String(formData.product || enquiry.product).slice(0, 80);
  enquiry.currentStep = nextStep;
  enquiry.documents = nextDocuments;
  if (stepChanged) enquiry.history = makeHistory(enquiry, 'progressed', `Moved to step ${nextStep + 1}`);
  await enquiry.save();
  return res.json({ success: true, enquiry: publicEnquiry(enquiry) });
}

async function submitEnquiry(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (!enquiry) return;
  if (enquiry.status !== 'draft') {
    return res.status(409).json({
      success: false,
      message: 'This enquiry has already been submitted.',
    });
  }
  if (!enquiry.formData?.phoneVerified || !enquiry.formData?.confirmed) {
    return res.status(400).json({ success: false, message: 'Verify the mobile number and confirm the enquiry details before submitting.' });
  }
  enquiry.status = 'submitted';
  enquiry.currentStep = MAX_STEP;
  enquiry.history = makeHistory(enquiry, 'submitted', 'Application submitted');
  await enquiry.save();
  return res.json({ success: true, enquiry: publicEnquiry(enquiry) });
}

async function addDocuments(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (!enquiry) return;

  const incoming = Array.isArray(req.body.documents)
    ? req.body.documents
    : req.body.document
      ? [req.body.document]
      : [];

  if (incoming.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Choose at least one PDF, PNG, JPEG or WebP file to upload.',
    });
  }

  const existing = Array.isArray(enquiry.documents) ? enquiry.documents : [];
  if (!validDocuments(incoming, existing)) {
    return res.status(400).json({
      success: false,
      message: 'Upload up to 10 PDF, PNG, JPEG or WebP files with 5 MB total size or less.',
    });
  }

  const normalizedAdditions = incoming.map(document => ({
    name: document.name.trim(),
    ...(typeof document.type === 'string' ? { type: document.type } : {}),
    size: Number(document.size),
    dataUrl: document.dataUrl,
  }));

  enquiry.documents = [...existing, ...normalizedAdditions];
  for (const document of normalizedAdditions) {
    enquiry.history = makeHistory(enquiry, 'document_added', `Added document: ${document.name}`);
  }
  await enquiry.save();
  return res.json({ success: true, enquiry: publicEnquiry(enquiry) });
}

async function addReply(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (!enquiry) return;
  const message = String(req.body.message || '').trim();
  if (!message || message.length > 2000) {
    return res.status(400).json({ success: false, message: 'Enter a reply under 2,000 characters.' });
  }
  const replies = Array.isArray(enquiry.replies) ? enquiry.replies : [];
  enquiry.replies = [...replies, { message, at: new Date().toISOString(), sender: 'customer' }].slice(-100);
  enquiry.history = makeHistory(enquiry, 'reply', 'Customer sent a reply');
  await enquiry.save();
  return res.json({ success: true, enquiry: publicEnquiry(enquiry) });
}

async function sendMobileOtp(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (!enquiry) return;
  if (enquiry.status !== 'draft') {
    return res.status(409).json({ success: false, message: 'Submitted enquiries cannot be modified.' });
  }
  const mobile = String(enquiry.formData?.mobile || '').replace(/\D/g, '');
  if (!/^\d{10}$/.test(mobile)) {
    return res.status(400).json({ success: false, message: 'Enter a valid 10-digit mobile number first.' });
  }
  if (enquiry.formData?.phoneVerified) {
    return res.json({ success: true, alreadyVerified: true, message: 'This mobile number is already verified.' });
  }
  if (enquiry.verificationOtpSentAt && Date.now() - new Date(enquiry.verificationOtpSentAt).getTime() < 60_000) {
    return res.status(429).json({ success: false, message: 'Please wait a minute before requesting another code.' });
  }
  try {
    await sendOtp(mobile);
  } catch (error) {
    console.error('Enquiry OTP SMS error:', error.message);
    const message = error.name === 'AbortError'
      ? 'Fast2SMS did not respond in time. Try sending the OTP again.'
      : error.message.includes('FAST2SMS_API_KEY')
      ? 'Add FAST2SMS_API_KEY to backend/.env to send SMS OTPs.'
      : error.message.includes('FAST2SMS_OTP_ID')
        ? 'Add your approved Fast2SMS Smart OTP template ID as FAST2SMS_OTP_ID in backend/.env.'
        : 'Fast2SMS could not send the OTP. Check the API key, Smart OTP template, API access and wallet balance.';
    return res.status(503).json({ success: false, message });
  }
  enquiry.verificationOtpExpiresAt = new Date(Date.now() + 5 * 60_000);
  enquiry.verificationOtpSentAt = new Date();
  enquiry.verificationOtpMobile = mobile;
  await enquiry.save();
  return res.json({ success: true, message: 'Verification code sent to your mobile number.' });
}

async function verifyMobileOtp(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (!enquiry) return;
  if (enquiry.status !== 'draft') {
    return res.status(409).json({ success: false, message: 'Submitted enquiries cannot be modified.' });
  }
  const otp = String(req.body.otp || '');
  if (!/^\d{6}$/.test(otp) || !enquiry.verificationOtpSentAt
      || !enquiry.verificationOtpExpiresAt
      || enquiry.verificationOtpMobile !== String(enquiry.formData?.mobile || '').replace(/\D/g, '')
      || new Date(enquiry.verificationOtpExpiresAt).getTime() <= Date.now()) {
    return res.status(400).json({ success: false, message: 'The verification code is invalid, expired or locked. Request a new code.' });
  }
  let verified;
  try {
    verified = await verifyOtp(enquiry.verificationOtpMobile, otp);
  } catch (error) {
    console.error('Enquiry OTP verification error:', error.message);
    const message = error.name === 'AbortError'
      ? 'Fast2SMS did not respond in time. Try verifying the code again.'
      : error.message.includes('FAST2SMS_API_KEY')
        ? 'Add FAST2SMS_API_KEY to backend/.env to verify SMS OTPs.'
        : 'Fast2SMS could not verify the code right now. Check the provider settings and try again.';
    return res.status(503).json({ success: false, message });
  }
  if (!verified) {
    return res.status(400).json({ success: false, message: 'That code is incorrect or expired. Check the SMS and try again.' });
  }
  enquiry.formData = { ...safeObject(enquiry.formData), phoneVerified: true };
  enquiry.verificationOtpExpiresAt = null;
  enquiry.verificationOtpMobile = null;
  enquiry.history = makeHistory(enquiry, 'verified', 'Mobile number verified with Fast2SMS OTP');
  await enquiry.save();
  return res.json({ success: true, message: 'Mobile number verified.', enquiry: publicEnquiry(enquiry) });
}

async function resendMobileOtp(req, res) {
  const enquiry = await findOwnedEnquiry(req, res);
  if (!enquiry) return;
  if (enquiry.status !== 'draft') {
    return res.status(409).json({ success: false, message: 'Submitted enquiries cannot be modified.' });
  }
  const mobile = String(enquiry.formData?.mobile || '').replace(/\D/g, '');
  if (enquiry.formData?.phoneVerified || !enquiry.verificationOtpSentAt
      || enquiry.verificationOtpMobile !== mobile
      || !enquiry.verificationOtpExpiresAt
      || new Date(enquiry.verificationOtpExpiresAt).getTime() <= Date.now()) {
    return res.status(400).json({ success: false, message: 'There is no active code to resend. Request a new OTP.' });
  }
  if (Date.now() - new Date(enquiry.verificationOtpSentAt).getTime() < 60_000) {
    return res.status(429).json({ success: false, message: 'Please wait a minute before requesting another code.' });
  }
  try {
    await resendOtp(mobile);
    enquiry.verificationOtpSentAt = new Date();
    await enquiry.save();
    return res.json({ success: true, message: 'The same verification code was resent to your mobile number.' });
  } catch (error) {
    console.error('Enquiry OTP resend error:', error.message);
    const message = error.name === 'AbortError'
      ? 'Fast2SMS did not respond in time. Try resending the code again.'
      : 'Fast2SMS could not resend the code. Check the provider settings and try again.';
    return res.status(503).json({ success: false, message });
  }
}

module.exports = { listEnquiries, createEnquiry, getEnquiry, updateEnquiry, submitEnquiry, addDocuments, addReply, sendMobileOtp, verifyMobileOtp, resendMobileOtp };
