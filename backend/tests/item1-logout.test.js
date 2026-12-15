const test = require('node:test');
const assert = require('node:assert/strict');
const argon2 = require('argon2');

process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret';
process.env.NODE_ENV = 'test';

const { app, sessionStore } = require('../src/app');
const { Customer, CustomerCredential } = require('../src/models');
const { installInMemorySessionStore, startTestServer } = require('./helpers/testServer');

test('logout destroys session so GET /api/auth/me returns 401', async (t) => {
  installInMemorySessionStore(sessionStore);

  const passwordHash = await argon2.hash('ValidPass!2026#9');
  const passwordChangedAt = new Date('2026-01-01T00:00:00.000Z');
  const customerRecord = {
    id: 1,
    firstName: 'Asha',
    lastName: 'Verma',
    email: 'asha@example.com',
    username: 'ashaverma',
    phoneNumber: '+919876543210',
    status: 'active',
  };

  t.mock.method(Customer, 'findOne', async () => customerRecord);
  t.mock.method(Customer, 'findByPk', async (id) => (id === 1 ? customerRecord : null));
  t.mock.method(CustomerCredential, 'findOne', async () => ({
    customerId: 1,
    passwordHash,
    passwordChangedAt,
  }));

  const srv = await startTestServer(app);
  t.after(() => srv.close());

  const client = srv.createClient();

  const loginRes = await client.request('/api/auth/login', {
    method: 'POST',
    includeCsrf: true,
    body: { identifier: 'asha@example.com', password: 'ValidPass!2026#9' },
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.body.success, true);

  // Session regenerated on login; fetch fresh CSRF token for subsequent write.
  client.csrfToken = null;

  const meBefore = await client.request('/api/auth/me');
  assert.equal(meBefore.status, 200);
  assert.equal(meBefore.body.customer.email, 'asha@example.com');

  const logoutRes = await client.request('/api/auth/logout', {
    method: 'POST',
    includeCsrf: true,
    body: {},
  });
  assert.equal(logoutRes.status, 200);
  assert.equal(logoutRes.body.success, true);

  const meAfter = await client.request('/api/auth/me');
  assert.equal(meAfter.status, 401);
});
