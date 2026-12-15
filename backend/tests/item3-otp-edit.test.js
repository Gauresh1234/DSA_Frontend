const test = require('node:test');
const assert = require('node:assert/strict');
const session = require('express-session');
const argon2 = require('argon2');

process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret';
process.env.NODE_ENV = 'test';
process.env.FAST2SMS_API_KEY = 'test-fast2sms-key';
process.env.FAST2SMS_OTP_ID = 'test-otp-id';

const { createApp } = require('../src/app');
const { Customer, CustomerCredential } = require('../src/models');
const Enquiry = require('../src/models/Enquiry');
const { startTestServer } = require('./helpers/testServer');

function makeEnquiryInstance(data) {
  const instance = {
    ...data,
    toJSON() {
      return {
        id: this.id,
        customerId: this.customerId,
        enquiryCode: this.enquiryCode,
        product: this.product,
        status: this.status,
        currentStep: this.currentStep,
        formData: this.formData,
        documents: this.documents,
        replies: this.replies,
        history: this.history,
        verificationOtpExpiresAt: this.verificationOtpExpiresAt,
        verificationOtpSentAt: this.verificationOtpSentAt,
        verificationOtpMobile: this.verificationOtpMobile,
      };
    },
    async save() {
      return this;
    },
  };
  return instance;
}

test('verified mobile stays verified when editing loan amount, and resets when mobile changes', async (t) => {
  const fast2SmsCalls = [];
  const originalFetch = global.fetch;

  // Stub Fast2SMS externally while letting local HTTP test calls pass through
  t.mock.method(global, 'fetch', async (url, init) => {
    if (String(url).startsWith('https://www.fast2sms.com/')) {
      const payload = JSON.parse(init.body);
      fast2SmsCalls.push({ url: String(url), payload });
      const ok = !String(url).endsWith('/verify') || payload.otp === '654321';
      return new Response(
        JSON.stringify(ok ? { return: true } : { return: false, status_code: 400, message: 'Invalid OTP' }),
        { status: ok ? 200 : 400, headers: { 'content-type': 'application/json' } }
      );
    }
    return originalFetch(url, init);
  });

  const app = createApp({ sessionStore: new session.MemoryStore() });
  const srv = await startTestServer(app);
  t.after(() => srv.close());

  const passwordHash = await argon2.hash('ValidPass!2026#9');
  const passwordChangedAt = new Date('2026-01-01T00:00:00.000Z');
  const customerRecord = {
    id: 1,
    firstName: 'Asha',
    lastName: 'Verma',
    email: 'asha@example.com',
    username: 'ashaverma',
    status: 'active',
  };

  let enquiryRecord = null;
  t.mock.method(Customer, 'findOne', async () => customerRecord);
  t.mock.method(Customer, 'findByPk', async (id) => (id === 1 ? customerRecord : null));
  t.mock.method(CustomerCredential, 'findOne', async () => ({
    customerId: 1,
    passwordHash,
    passwordChangedAt,
  }));
  t.mock.method(Enquiry, 'create', async (payload) => {
    enquiryRecord = makeEnquiryInstance({ id: 101, status: 'draft', ...payload });
    return enquiryRecord;
  });
  t.mock.method(Enquiry, 'findOne', async ({ where }) => {
    if (enquiryRecord && Number(where.id) === enquiryRecord.id && where.customerId === enquiryRecord.customerId) {
      return enquiryRecord;
    }
    return null;
  });

  const client = srv.createClient();
  const loginRes = await client.request('/api/auth/login', {
    method: 'POST',
    includeCsrf: true,
    body: { identifier: 'asha@example.com', password: 'ValidPass!2026#9' },
  });
  assert.equal(loginRes.status, 200);
  client.csrfToken = null;

  const createRes = await client.request('/api/enquiries', {
    method: 'POST',
    includeCsrf: true,
    body: {
      formData: { product: 'Home loan', amount: '50', tenure: '20', city: 'Mumbai', mobile: '9876543210' },
      currentStep: 0,
    },
  });
  assert.equal(createRes.status, 201);

  const sendOtpRes = await client.request('/api/enquiries/101/send-otp', {
    method: 'POST',
    includeCsrf: true,
    body: {},
  });
  assert.equal(sendOtpRes.status, 200);
  assert.equal(fast2SmsCalls.length, 1);

  const verifyRes = await client.request('/api/enquiries/101/verify-otp', {
    method: 'POST',
    includeCsrf: true,
    body: { otp: '654321' },
  });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.body.enquiry.formData.phoneVerified, true);

  // Edit loan amount without changing mobile -> remains verified
  const editAmountRes = await client.request('/api/enquiries/101', {
    method: 'PATCH',
    includeCsrf: true,
    body: {
      formData: { ...verifyRes.body.enquiry.formData, amount: '75', consent: true },
      currentStep: 2,
    },
  });
  assert.equal(editAmountRes.status, 200);
  assert.equal(editAmountRes.body.enquiry.formData.phoneVerified, true);
  assert.equal(editAmountRes.body.enquiry.formData.amount, '75');

  // Calling send-otp while already verified does not send SMS and marks alreadyVerified
  const alreadyRes = await client.request('/api/enquiries/101/send-otp', {
    method: 'POST',
    includeCsrf: true,
    body: {},
  });
  assert.equal(alreadyRes.status, 200);
  assert.equal(alreadyRes.body.alreadyVerified, true);
  assert.equal(fast2SmsCalls.length, 2); // send + verify only, no extra SMS

  // Changing mobile number clears phoneVerified and old OTP metadata
  const changeMobileRes = await client.request('/api/enquiries/101', {
    method: 'PATCH',
    includeCsrf: true,
    body: {
      formData: { ...editAmountRes.body.enquiry.formData, mobile: '9123456789' },
      currentStep: 0,
    },
  });
  assert.equal(changeMobileRes.status, 200);
  assert.equal(changeMobileRes.body.enquiry.formData.phoneVerified, false);

  // Allow past 60s cooldown for test simulation and send OTP to the new mobile
  enquiryRecord.verificationOtpSentAt = new Date(Date.now() - 61_000);
  const newOtpRes = await client.request('/api/enquiries/101/send-otp', {
    method: 'POST',
    includeCsrf: true,
    body: {},
  });
  assert.equal(newOtpRes.status, 200);
  assert.equal(newOtpRes.body.alreadyVerified, undefined);
  assert.equal(fast2SmsCalls[2].payload.mobile, '9123456789');
});
