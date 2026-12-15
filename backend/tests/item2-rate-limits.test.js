const test = require('node:test');
const assert = require('node:assert/strict');
const session = require('express-session');
const argon2 = require('argon2');

process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret';
process.env.NODE_ENV = 'test';

const { createApp } = require('../src/app');
const sequelize = require('../src/config/database');
const { Customer, CustomerCredential } = require('../src/models');
const Enquiry = require('../src/models/Enquiry');
const { startTestServer } = require('./helpers/testServer');

test('general API rate limit is raised above 100 and returns JSON on 429', async (t) => {
  const app = createApp({ sessionStore: new session.MemoryStore() });
  const srv = await startTestServer(app);
  t.after(() => srv.close());

  const client = srv.createClient();

  for (let i = 0; i < 120; i += 1) {
    const res = await client.request('/api/health');
    assert.equal(res.status, 200, `Expected 200 at request ${i + 1}`);
  }

  let limitedRes = null;
  for (let i = 120; i < 310; i += 1) {
    const res = await client.request('/api/health');
    if (res.status === 429) {
      limitedRes = res;
      break;
    }
  }

  assert.ok(limitedRes, 'Expected general limiter to trigger 429 after 300 requests');
  assert.equal(limitedRes.status, 429);
  assert.equal(limitedRes.body?.success, false);
  assert.match(limitedRes.body?.message || '', /Too many requests, please wait a few minutes/i);
});

test('strict rate limits protect login, registration, and all OTP send/verify routes with JSON 429s', async (t) => {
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

  let findCustomerResult = null;
  t.mock.method(Customer, 'findOne', async () => findCustomerResult);
  t.mock.method(Customer, 'findByPk', async (id) => (id === 1 ? customerRecord : null));
  t.mock.method(CustomerCredential, 'findOne', async () => ({
    customerId: 1,
    passwordHash,
    passwordChangedAt,
  }));
  t.mock.method(Enquiry, 'findOne', async () => null);
  t.mock.method(sequelize, 'transaction', async () => ({
    LOCK: { UPDATE: 'UPDATE' },
    finished: false,
    commit: async function () { this.finished = true; },
    rollback: async function () { this.finished = true; },
  }));

  async function expectStrictLimit(client, path, body, maxAttempts) {
    let got429 = null;
    for (let i = 0; i < maxAttempts + 2; i += 1) {
      const res = await client.request(path, { method: 'POST', includeCsrf: true, body });
      if (res.status === 429) {
        got429 = res;
        break;
      }
      assert.ok(res.status !== 403, `${path} failed CSRF at attempt ${i + 1}`);
    }
    assert.ok(got429, `Expected ${path} to enforce strict 429 within ${maxAttempts + 2} attempts`);
    assert.equal(got429.body?.success, false);
    assert.equal(typeof got429.body?.message, 'string');
    assert.ok(got429.body.message.length > 0);
  }

  // First log in an authenticated client for enquiry OTP routes before hitting login limit
  findCustomerResult = customerRecord;
  const authClient = srv.createClient();
  const loginOk = await authClient.request('/api/auth/login', {
    method: 'POST',
    includeCsrf: true,
    body: { identifier: 'asha@example.com', password: 'ValidPass!2026#9' },
  });
  assert.equal(loginOk.status, 200);
  authClient.csrfToken = null;
  findCustomerResult = null;

  await expectStrictLimit(authClient, '/api/enquiries/1/send-otp', {}, 5);
  await expectStrictLimit(authClient, '/api/enquiries/1/verify-otp', { otp: '000000' }, 10);
  await expectStrictLimit(authClient, '/api/enquiries/1/resend-otp', {}, 5);

  const anonClient = srv.createClient();
  await expectStrictLimit(anonClient, '/api/auth/login', { identifier: 'bad', password: 'bad' }, 10);
  await expectStrictLimit(anonClient, '/api/register', { email: 'bad' }, 10);
  await expectStrictLimit(anonClient, '/api/otp/verify', { customerId: 1, otp: '000000' }, 10);
  await expectStrictLimit(anonClient, '/api/otp/resend-registration', { customerId: 1, email: 'bad@example.com' }, 5);
  await expectStrictLimit(anonClient, '/api/auth/forgot-password', { email: 'bad@example.com' }, 5);
  await expectStrictLimit(anonClient, '/api/auth/verify-reset-otp', { email: 'bad@example.com', otp: '000000' }, 10);
  await expectStrictLimit(anonClient, '/api/auth/reset-password', { newPassword: 'ValidPassword123!' }, 10);
});
