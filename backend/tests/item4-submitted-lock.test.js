const test = require('node:test');
const assert = require('node:assert/strict');
const session = require('express-session');
const argon2 = require('argon2');

process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret';
process.env.NODE_ENV = 'test';

const { createApp } = require('../src/app');
const { Customer, CustomerCredential } = require('../src/models');
const Enquiry = require('../src/models/Enquiry');
const { startTestServer } = require('./helpers/testServer');

function makeEnquiry(data) {
  return {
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
      };
    },
    async save() {
      return this;
    },
  };
}

test('submitted enquiries reject PATCH/submit with 409 while allowing replies and 5 MB-enforced document additions', async (t) => {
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

  const enquiryRecord = makeEnquiry({
    id: 202,
    customerId: 1,
    enquiryCode: 'FC-202',
    product: 'Home loan',
    status: 'draft',
    currentStep: 9,
    formData: {
      product: 'Home loan',
      amount: '50',
      tenure: '20',
      mobile: '9876543210',
      phoneVerified: true,
      confirmed: true,
    },
    documents: [],
    replies: [],
    history: [{ action: 'created', detail: 'Enquiry started', at: '2026-01-01T00:00:00.000Z' }],
  });

  t.mock.method(Customer, 'findOne', async () => customerRecord);
  t.mock.method(Customer, 'findByPk', async (id) => (id === 1 ? customerRecord : null));
  t.mock.method(CustomerCredential, 'findOne', async () => ({
    customerId: 1,
    passwordHash,
    passwordChangedAt,
  }));
  t.mock.method(Enquiry, 'findOne', async ({ where }) => {
    if (Number(where.id) === enquiryRecord.id && where.customerId === enquiryRecord.customerId) {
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

  // Submit the draft enquiry
  const submitRes = await client.request('/api/enquiries/202/submit', {
    method: 'POST',
    includeCsrf: true,
    body: {},
  });
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.body.enquiry.status, 'submitted');

  // Re-submitting returns 409
  const resubmitRes = await client.request('/api/enquiries/202/submit', {
    method: 'POST',
    includeCsrf: true,
    body: {},
  });
  assert.equal(resubmitRes.status, 409);

  // Direct PATCH to submitted enquiry returns 409 and leaves data unchanged
  const patchRes = await client.request('/api/enquiries/202', {
    method: 'PATCH',
    includeCsrf: true,
    body: {
      formData: { ...enquiryRecord.formData, amount: '999', product: 'Personal loan' },
      product: 'Personal loan',
      currentStep: 0,
    },
  });
  assert.equal(patchRes.status, 409);
  assert.equal(enquiryRecord.formData.amount, '50');
  assert.equal(enquiryRecord.product, 'Home loan');
  assert.equal(enquiryRecord.currentStep, 10);

  // OTP send on submitted enquiry returns 409
  const otpRes = await client.request('/api/enquiries/202/send-otp', {
    method: 'POST',
    includeCsrf: true,
    body: {},
  });
  assert.equal(otpRes.status, 409);

  // Dedicated document addition works after submission and logs in history
  const doc1 = {
    name: 'salary-slip.pdf',
    type: 'application/pdf',
    size: 3 * 1024 * 1024,
    dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
  };
  const addDocRes = await client.request('/api/enquiries/202/documents', {
    method: 'POST',
    includeCsrf: true,
    body: { documents: [doc1] },
  });
  assert.equal(addDocRes.status, 200);
  assert.equal(addDocRes.body.enquiry.documents.length, 1);
  assert.ok(addDocRes.body.enquiry.history.some(h => h.action === 'document_added' && h.detail.includes('salary-slip.pdf')));

  // Exceeding 5 MB total across existing + new documents is rejected on the server
  const doc2TooLargeTotal = {
    name: 'bank-statement.pdf',
    type: 'application/pdf',
    size: 3 * 1024 * 1024,
    dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
  };
  const overLimitRes = await client.request('/api/enquiries/202/documents', {
    method: 'POST',
    includeCsrf: true,
    body: { documents: [doc2TooLargeTotal] },
  });
  assert.equal(overLimitRes.status, 400);
  assert.equal(enquiryRecord.documents.length, 1);

  // Disallowed file type is rejected
  const invalidTypeRes = await client.request('/api/enquiries/202/documents', {
    method: 'POST',
    includeCsrf: true,
    body: {
      documents: [{ name: 'notes.txt', type: 'text/plain', size: 100, dataUrl: 'data:text/plain;base64,SGVsbG8=' }],
    },
  });
  assert.equal(invalidTypeRes.status, 400);

  // Replies still work after submission
  const replyRes = await client.request('/api/enquiries/202/replies', {
    method: 'POST',
    includeCsrf: true,
    body: { message: 'Attached salary slip.' },
  });
  assert.equal(replyRes.status, 200);
  assert.equal(replyRes.body.enquiry.replies.length, 1);
  assert.equal(replyRes.body.enquiry.replies[0].message, 'Attached salary slip.');
});
