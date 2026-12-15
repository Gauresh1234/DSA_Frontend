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

test('with_lender enquiry returns previous replies and accepts new replies without fake messages', async (t) => {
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

  const enquiryRecord = {
    id: 303,
    customerId: 1,
    enquiryCode: 'FC-303',
    product: 'Home loan',
    status: 'with_lender',
    currentStep: 10,
    formData: { product: 'Home loan', amount: '50', tenure: '20' },
    documents: [],
    replies: [
      { message: 'Initial note to advisor', at: '2026-12-01T09:00:00.000Z', sender: 'customer' },
    ],
    history: [{ action: 'submitted', detail: 'Application submitted', at: '2026-12-01T08:00:00.000Z' }],
    toJSON() {
      return { ...this };
    },
    async save() {
      return this;
    },
  };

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

  const getRes = await client.request('/api/enquiries/303');
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.enquiry.replies.length, 1);
  assert.equal(getRes.body.enquiry.replies[0].message, 'Initial note to advisor');

  const postReplyRes = await client.request('/api/enquiries/303/replies', {
    method: 'POST',
    includeCsrf: true,
    body: { message: 'Follow-up reply from customer' },
  });
  assert.equal(postReplyRes.status, 200);
  assert.equal(postReplyRes.body.enquiry.replies.length, 2);
  assert.equal(postReplyRes.body.enquiry.replies[1].message, 'Follow-up reply from customer');
});
