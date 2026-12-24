import test from 'node:test'
import assert from 'node:assert/strict'

import { PORTAL_METHOD_PREFIX, createFrappeAdapter } from '../src/services/adapters/frappeAdapter.js'
import { MOCK_EMAIL_CODE, createMockAdapter } from '../src/services/adapters/mockAdapter.js'
import {
  clearDashboardSnapshot,
  getSnapshotToken,
  readDashboardSnapshot,
  saveDashboardSnapshot,
  updateSnapshotCustomer,
} from '../src/services/dashboardSnapshot.js'
import {
  getProfileForm,
  hasProfileChanges,
  normaliseMobile,
  validateNewEmail,
  validateProfile,
} from '../src/services/profileDetails.js'

const email = 'demo@example.com'
const customer = { firstName: 'Asha', lastName: 'Demo', email, mobile: '9876543210' }
const statusIs = status => error => error.response?.status === status

test('names and mobile numbers are checked before saving', () => {
  assert.deepEqual(validateProfile(getProfileForm(customer)), {})
  assert.deepEqual(Object.keys(validateProfile({ firstName: 'A', lastName: ' ', mobile: '' })), ['firstName', 'lastName', 'mobile'])
  assert.ok(validateProfile({ ...customer, mobile: '12345' }).mobile)

  assert.equal(normaliseMobile('98765 43210'), '+919876543210')
  assert.equal(normaliseMobile('+44 7400 123456'), '+447400123456')
  assert.equal(normaliseMobile('12345'), '')
})

test('writing the same details differently is not a change', () => {
  const form = getProfileForm(customer)
  assert.equal(hasProfileChanges(form, customer), false)
  assert.equal(hasProfileChanges({ ...form, firstName: ' Asha ', mobile: '09876543210' }, customer), false)
  assert.equal(hasProfileChanges({ ...form, mobile: '9876543211' }, customer), true)
  assert.equal(hasProfileChanges({ ...form, mobile: '' }, customer), true)
  assert.equal(hasProfileChanges({ ...form, lastName: 'Rao' }, customer), true)
  assert.equal(hasProfileChanges(getProfileForm({ ...customer, mobile: '' }), { ...customer, mobile: '' }), false)
})

test('a new email must be valid and different', () => {
  assert.ok(validateNewEmail(' ', email))
  assert.ok(validateNewEmail('asha@', email))
  assert.match(validateNewEmail('DEMO@example.com', email), /already your email/)
  assert.equal(validateNewEmail('asha@example.com', email), '')
})

test('mock: saved details come back on the next load, and need a login', async () => {
  const adapter = createMockAdapter({ initialSignedInEmail: email })
  await adapter.updateProfile({ firstName: 'Asha', lastName: 'Rao', mobile: '+919876543211' })
  const { customer: loaded } = await adapter.getCurrentCustomer()
  assert.equal(loaded.lastName, 'Rao')
  assert.equal(loaded.mobile, '+919876543211')

  await assert.rejects(adapter.updateProfile({ firstName: 'A', lastName: 'Rao', mobile: '9876543211' }), statusIs(417))
  await assert.rejects(createMockAdapter().updateProfile(customer), statusIs(401))
})

test('mock: the email changes only with the code, and the enquiries stay', async () => {
  const adapter = createMockAdapter({ initialSignedInEmail: email })
  const before = (await adapter.getEnquiries()).items.length
  assert.ok(before > 0)

  await assert.rejects(adapter.requestEmailChange({ email }), statusIs(409))
  await adapter.requestEmailChange({ email: 'asha@example.com' })
  await assert.rejects(adapter.verifyEmailChange({ email: 'asha@example.com', otp: '000000' }), statusIs(400))
  await assert.rejects(adapter.verifyEmailChange({ email: 'other@example.com', otp: MOCK_EMAIL_CODE }), statusIs(400))
  assert.equal((await adapter.getCurrentCustomer()).customer.email, email)

  await adapter.verifyEmailChange({ email: 'asha@example.com', otp: MOCK_EMAIL_CODE })
  assert.equal((await adapter.getCurrentCustomer()).customer.email, 'asha@example.com')
  assert.equal((await adapter.getEnquiries()).items.length, before)
})

test('frappe: saving sends the CSRF token and replaces the remembered customer', async () => {
  const calls = []
  const me = { email, first_name: 'Asha', last_name: 'Demo', mobile: '9876543210', csrf_token: 'token-1' }
  const adapter = createFrappeAdapter({
    siteUrl: 'http://site.test',
    fetchImpl: async (url, options) => {
      const name = new URL(url).pathname.replace(PORTAL_METHOD_PREFIX, '')
      calls.push({ name, headers: options.headers, body: options.body && JSON.parse(options.body) })
      const message = name === 'me' ? me : { ...me, last_name: 'Rao', csrf_token: undefined }
      return { ok: true, status: 200, json: async () => ({ message }) }
    },
  })

  await adapter.getCurrentCustomer()
  const saved = await adapter.updateProfile({ firstName: 'Asha', lastName: 'Rao', mobile: '+919876543210' })
  assert.equal(saved.customer.lastName, 'Rao')
  assert.equal(calls[1].name, 'update_profile')
  assert.equal(calls[1].headers['X-Frappe-CSRF-Token'], 'token-1')
  assert.deepEqual(calls[1].body, { first_name: 'Asha', last_name: 'Rao', mobile: '+919876543210' })
  assert.equal((await adapter.getCurrentCustomer()).customer.lastName, 'Rao')
  assert.equal(calls.length, 2)
})

test('frappe: a missing profile method is reported as not available', async () => {
  const adapter = createFrappeAdapter({
    siteUrl: 'http://site.test',
    fetchImpl: async () => ({
      ok: false,
      status: 417,
      json: async () => ({ message: 'Failed to get method for command dsa_loan.customer_portal.update_profile' }),
    }),
  })
  for (const call of [adapter.updateProfile(customer), adapter.requestEmailChange({ email }), adapter.verifyEmailChange({ email, otp: '1' })]) {
    await assert.rejects(call, { code: 'BACKEND_NOT_AVAILABLE' })
  }
})

test('the dashboard greets with the new name after a change', () => {
  clearDashboardSnapshot()
  updateSnapshotCustomer({ firstName: 'Ria' })
  assert.equal(readDashboardSnapshot(), null)

  saveDashboardSnapshot({ customer, enquiries: [] }, getSnapshotToken())
  updateSnapshotCustomer({ ...customer, firstName: 'Ria' })
  assert.equal(readDashboardSnapshot().customer.firstName, 'Ria')
  clearDashboardSnapshot()
})
