import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { BackendNotAvailableError } from '../src/services/adapters/errors.js'
import { getApiAdapter, resolveApiAdapterName } from '../src/services/api.js'
import frappeAdapter, {
  PORTAL_METHOD_PREFIX,
  createFrappeAdapter,
  parseServerMessages,
} from '../src/services/adapters/frappeAdapter.js'
import mockAdapter, { createMockAdapter } from '../src/services/adapters/mockAdapter.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')

async function listSourceFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...await listSourceFiles(fullPath))
    } else if (/\.(js|mjs|vue)$/.test(entry.name)) {
      files.push(fullPath)
    }
  }
  return files
}

test('frontend/src never uses optional chaining directly on import.meta?.env (breaks Vite env injection)', async () => {
  const files = await listSourceFiles(srcDir)
  assert.ok(files.length > 0)
  for (const filePath of files) {
    const content = await fs.readFile(filePath, 'utf8')
    assert.equal(
      content.includes('import.meta?.env'),
      false,
      `${path.relative(srcDir, filePath)} must use import.meta.env instead of import.meta?.env`
    )
  }
})

test('resolveApiAdapterName defaults to frappe, supports mock, and rejects retired express option', () => {
  assert.equal(resolveApiAdapterName({}), 'frappe')
  assert.equal(resolveApiAdapterName({ VITE_API_ADAPTER: '' }), 'frappe')
  assert.equal(resolveApiAdapterName({ VITE_API_ADAPTER: ' frappe ' }), 'frappe')
  assert.equal(resolveApiAdapterName({ VITE_API_ADAPTER: 'Mock' }), 'mock')
  assert.throws(() => resolveApiAdapterName({ VITE_API_ADAPTER: 'express' }), /VITE_API_ADAPTER/)
  assert.equal(getApiAdapter('frappe'), frappeAdapter)
  assert.equal(getApiAdapter('mock'), mockAdapter)
})

test('frappeAdapter implements only version 1 contract methods and strips legacy Express/OTP functions', () => {
  const expectedKeys = [
    'signUp',
    'getCurrentCustomer',
    'loginCustomer',
    'logoutCustomer',
    'requestPasswordReset',
    'createEnquiry',
    'getEnquiries',
    'getEnquiry',
    'clearCsrfToken',
    'clearCustomerSessionCache',
    'setCachedCustomerSession',
  ]
  for (const key of expectedKeys) {
    assert.equal(typeof frappeAdapter[key], 'function', `Expected frappeAdapter.${key}`)
  }

  for (const removed of [
    'getCsrfToken',
    'getSecurityQuestions',
    'getCaptcha',
    'registerCustomer',
    'verifyRegistrationOtp',
    'resendRegistrationOtp',
    'verifyPasswordResetOtp',
    'resetPassword',
    'saveEnquiry',
    'submitEnquiry',
    'sendEnquiryMobileOtp',
    'verifyEnquiryMobileOtp',
    'resendEnquiryMobileOtp',
    'addEnquiryDocuments',
    'addEnquiryReply',
  ]) {
    assert.equal(removed in frappeAdapter, false, `Legacy method ${removed} must be removed`)
  }
})

test('frappeAdapter executes signUp, login -> me CSRF in-memory, enquiries, reset, logout, and 403 CSRF retry once', async () => {
  const calls = []
  let activeCsrf = 'csrf-v1'
  let fail403Once = false

  const adapter = createFrappeAdapter({
    siteUrl: 'https://dsaloan.local',
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      const parsed = new URL(url)
      const pathname = parsed.pathname

      if (pathname === `${PORTAL_METHOD_PREFIX}sign_up`) {
        return new Response(
          JSON.stringify({ message: { status: 'verification_sent' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (pathname === '/api/method/login') {
        activeCsrf = 'csrf-login-1'
        return new Response(
          JSON.stringify({ message: 'Logged In' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (pathname === `${PORTAL_METHOD_PREFIX}me`) {
        return new Response(
          JSON.stringify({
            message: {
              email: 'asha@example.com',
              first_name: 'Asha',
              last_name: 'Tester',
              mobile: '9876543210',
              csrf_token: activeCsrf,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (pathname === `${PORTAL_METHOD_PREFIX}create_enquiry`) {
        if (fail403Once) {
          fail403Once = false
          activeCsrf = 'csrf-refreshed-2'
          return new Response(
            JSON.stringify({ message: 'Invalid CSRF Token' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(
          JSON.stringify({
            message: {
              id: 'CRM-LEAD-2026-00012',
              reference: 'CRM-LEAD-2026-00012',
              stage: 'received',
              created: '2026-12-15 11:02:00',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (pathname === `${PORTAL_METHOD_PREFIX}my_enquiries`) {
        return new Response(
          JSON.stringify({
            message: {
              items: [
                {
                  id: 'CRM-LEAD-2026-00012',
                  reference: 'CRM-LEAD-2026-00012',
                  loan_type: 'Home Loan',
                  loan_purpose: 'Purchase - Ready Property',
                  amount: 5000000,
                  tenure_months: 240,
                  city: 'Pune',
                  stage: 'received',
                  stage_label: 'Enquiry received',
                  action_needed: false,
                  application_id: null,
                  created: '2026-12-15 11:02:00',
                  updated: '2026-12-15 11:02:00',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (pathname === `${PORTAL_METHOD_PREFIX}get_enquiry`) {
        const reqId = parsed.searchParams.get('id')
        return new Response(
          JSON.stringify({
            message: {
              id: reqId,
              reference: reqId,
              loan_type: 'Home Loan',
              loan_purpose: 'Purchase - Ready Property',
              amount: 5000000,
              tenure_months: 240,
              city: 'Pune',
              stage: 'received',
              stage_label: 'Enquiry received',
              action_needed: false,
              application_id: null,
              created: '2026-12-15 11:02:00',
              updated: '2026-12-15 11:02:00',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (pathname === '/api/method/frappe.core.doctype.user.user.reset_password') {
        return new Response(
          JSON.stringify({ message: 'Password reset instructions have been sent to your email.' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (pathname === '/api/method/logout') {
        return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }

      return new Response('{}', { status: 404 })
    },
  })

  // signUp: no password, no CSRF header
  const signUpRes = await adapter.signUp({
    first_name: 'Asha',
    last_name: 'Tester',
    email: 'asha@example.com',
    mobile: '9876543210',
    consent: { accepted: true, version: '2026-12' },
  })
  assert.deepEqual(signUpRes, { status: 'verification_sent' })
  assert.equal(calls[0].init.headers['X-Frappe-CSRF-Token'], undefined)

  // loginCustomer: no CSRF header on /api/method/login, then calls me
  const loginRes = await adapter.loginCustomer({ identifier: 'asha@example.com', password: 'Secret' })
  assert.equal(loginRes.success, true)
  assert.deepEqual(loginRes.customer, {
    id: 'asha@example.com',
    email: 'asha@example.com',
    firstName: 'Asha',
    lastName: 'Tester',
    mobile: '9876543210',
  })
  assert.equal('csrf_token' in loginRes.customer, false)
  assert.equal(calls[1].url, 'https://dsaloan.local/api/method/login')
  assert.equal(calls[1].init.headers['X-Frappe-CSRF-Token'], undefined)
  assert.equal(calls[2].url, `https://dsaloan.local${PORTAL_METHOD_PREFIX}me`)
  // me is GET only (a POST after a reload would need the token we do not have yet)
  assert.equal(calls[2].init.method, 'GET')
  assert.equal(calls[2].init.body, undefined)

  // Cached me avoids redundant requests
  const meCached = await adapter.getCurrentCustomer()
  assert.equal(meCached.customer.email, 'asha@example.com')
  assert.equal(calls.filter(c => c.url.endsWith('customer_portal.me')).length, 1)

  // createEnquiry sends X-Frappe-CSRF-Token and retries once on 403 after refreshing me
  fail403Once = true
  const created = await adapter.createEnquiry({ loan_type: 'Home Loan', amount: 5000000 })
  assert.equal(created.id, 'CRM-LEAD-2026-00012')
  const createCalls = calls.filter(c => c.url.endsWith('create_enquiry'))
  assert.equal(createCalls.length, 2)
  assert.equal(createCalls[0].init.headers['X-Frappe-CSRF-Token'], 'csrf-login-1')
  assert.equal(createCalls[1].init.headers['X-Frappe-CSRF-Token'], 'csrf-refreshed-2')

  // my_enquiries and get_enquiry preserve exact proposal fields
  const list = await adapter.getEnquiries()
  assert.equal(list.items.length, 1)
  assert.equal(list.items[0].stage_label, 'Enquiry received')
  assert.equal(list.items[0].action_needed, false)
  assert.equal(list.items[0].application_id, null)
  const detail = await adapter.getEnquiry('CRM-LEAD-2026-00012')
  assert.equal(detail.id, 'CRM-LEAD-2026-00012')
  assert.equal(detail.tenure_months, 240)

  // requestPasswordReset sends no CSRF header and returns server message
  const reset = await adapter.requestPasswordReset({ email: 'asha@example.com' })
  assert.equal(reset.success, true)
  assert.match(reset.message, /Password reset instructions/i)
  const resetCall = calls.at(-1)
  assert.equal(resetCall.init.headers['X-Frappe-CSRF-Token'], undefined)
  assert.deepEqual(JSON.parse(resetCall.init.body), { user: 'asha@example.com' })

  // logoutCustomer sends X-Frappe-CSRF-Token and clears token + cached customer
  const loggedOut = await adapter.logoutCustomer()
  assert.equal(loggedOut.success, true)
  const logoutCall = calls.at(-1)
  assert.equal(logoutCall.init.headers['X-Frappe-CSRF-Token'], 'csrf-refreshed-2')
})

test('frappeAdapter handles fail-closed me shapes, _server_messages HTML stripping, 417 missing method, and 429', async () => {
  assert.equal(
    parseServerMessages('["{\\"message\\": \\"Unknown referral <b>BAD</b>\\"}", "{\\"message\\": \\"Try again.\\"}"]'),
    'Unknown referral BAD Try again.'
  )

  const failResponses = [
    new Response('<!doctype html><html>Login</html>', { status: 200 }),
    new Response(JSON.stringify({}), { status: 200 }),
    new Response(JSON.stringify({ message: { email: 'Guest', csrf_token: 'x' } }), { status: 200 }),
    new Response(JSON.stringify({ message: 'Guest' }), { status: 200 }),
    new Response(JSON.stringify({ message: 'Permission denied' }), { status: 403 }),
    new Response(JSON.stringify({ message: 'Not logged in' }), { status: 401 }),
  ]

  for (const res of failResponses) {
    let calls = 0
    const badMeAdapter = createFrappeAdapter({
      siteUrl: '',
      fetchImpl: async () => {
        calls += 1
        return res.clone()
      },
    })
    assert.deepEqual(await badMeAdapter.getCurrentCustomer(), { success: false, customer: null })
    assert.deepEqual(await badMeAdapter.getCurrentCustomer(), { success: false, customer: null })
    assert.equal(calls, 2, 'Non-session must never be cached')
  }

  // Malformed 200 / HTML 200 on login throws 502; 401 throws Invalid login credentials
  const badLogin = createFrappeAdapter({
    fetchImpl: async () => new Response('<html>Oops</html>', { status: 200 }),
  })
  await assert.rejects(
    () => badLogin.loginCustomer({ identifier: 'a@b.com', password: 'pw' }),
    err => err.response?.status === 502 && /Unexpected response/.test(err.message)
  )

  const invalidCreds = createFrappeAdapter({
    fetchImpl: async () => new Response(
      JSON.stringify({ message: 'Invalid login credentials', exc_type: 'AuthenticationError' }),
      { status: 401 }
    ),
  })
  await assert.rejects(
    () => invalidCreds.loginCustomer({ identifier: 'a@b.com', password: 'wrong' }),
    err => err.response?.status === 401 && err.response?.data?.message === 'Invalid login credentials'
  )

  // Staff/non-portal login where me refuses access: best-effort logout so no half session stays active
  const halfSessionCalls = []
  const staffAdapter = createFrappeAdapter({
    fetchImpl: async (url, init) => {
      halfSessionCalls.push({ url, method: init.method })
      if (url.endsWith('/api/method/login')) {
        return new Response(JSON.stringify({ message: 'Logged In' }), { status: 200 })
      }
      if (url.endsWith('customer_portal.me')) {
        return new Response(JSON.stringify({ message: 'Not permitted' }), { status: 403 })
      }
      if (url.endsWith('/api/method/logout')) {
        return new Response(JSON.stringify({}), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    },
  })
  const staffLogin = await staffAdapter.loginCustomer({ identifier: 'staff@example.com', password: 'pw' })
  assert.deepEqual(staffLogin, {
    success: false,
    message: 'This account does not have customer portal access.',
  })
  assert.equal(
    halfSessionCalls.some(call => call.url.endsWith('/api/method/logout') && call.method === 'POST'),
    true,
    'Expected best-effort POST /api/method/logout when me refuses access'
  )

  // 417 missing method -> BackendNotAvailableError
  const missingMethodAdapter = createFrappeAdapter({
    fetchImpl: async () => new Response(
      JSON.stringify({
        _server_messages: '["{\\"message\\": \\"Failed to get method for command dsa_loan.dsa_loan_portal.customer_portal.sign_up\\"}"]',
      }),
      { status: 417 }
    ),
  })
  await assert.rejects(
    () => missingMethodAdapter.signUp({ first_name: 'A', last_name: 'B', email: 'a@b.com', mobile: '9876543210', consent: { accepted: true, version: '2026-12' } }),
    err => err instanceof BackendNotAvailableError && err.response?.status === 417
  )

  // 417 validation error with HTML -> stripped message
  const validationAdapter = createFrappeAdapter({
    fetchImpl: async () => new Response(
      JSON.stringify({
        _server_messages: '["{\\"message\\": \\"Unknown referral code <strong>BAD99</strong>.\\"}"]',
      }),
      { status: 417 }
    ),
  })
  await assert.rejects(
    () => validationAdapter.createEnquiry({ loan_type: 'Home Loan' }),
    err => err.response?.status === 417 && err.response?.data?.message === 'Unknown referral code BAD99.'
  )

  // 429 rate limit
  const rateLimitedAdapter = createFrappeAdapter({
    fetchImpl: async () => new Response(JSON.stringify({}), { status: 429 }),
  })
  await assert.rejects(
    () => rateLimitedAdapter.requestPasswordReset({ email: 'a@b.com' }),
    err => err.response?.status === 429 && /Too many requests/i.test(err.response?.data?.message)
  )

  // Persistent 403 after CSRF refresh retries only once (does not loop)
  let postAttempts = 0
  const retryCapAdapter = createFrappeAdapter({
    fetchImpl: async (url) => {
      if (url.endsWith('customer_portal.me')) {
        return new Response(
          JSON.stringify({ message: { email: 'asha@example.com', first_name: 'Asha', last_name: 'T', mobile: '9876543210', csrf_token: 'tok-x' } }),
          { status: 200 }
        )
      }
      postAttempts += 1
      return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 })
    },
  })
  await retryCapAdapter.getCurrentCustomer()
  await assert.rejects(
    () => retryCapAdapter.createEnquiry({ loan_type: 'Home Loan' }),
    err => err.response?.status === 403
  )
  assert.equal(postAttempts, 2, 'Expected initial attempt plus single CSRF retry only')
})

test('mockAdapter seeds demo user and every enquiry stage, enforces contract validation, referral code, and 5-open limit', async () => {
  const adapter = createMockAdapter()

  // Logged out initially
  assert.deepEqual(await adapter.getCurrentCustomer(), { success: false, customer: null })

  // Wrong password fails with 401 Invalid login credentials
  await assert.rejects(
    () => adapter.loginCustomer({ identifier: 'demo@example.com', password: 'wrong' }),
    err => err.response?.status === 401 && err.response?.data?.message === 'Invalid login credentials'
  )

  // Seeded demo account logs in
  const login = await adapter.loginCustomer({ identifier: 'demo@example.com', password: 'Demo-Pass-2026' })
  assert.equal(login.success, true)
  assert.equal(login.customer.email, 'demo@example.com')

  // Seeded enquiries include every v1 stage + action_needed + closed + not_proceeding
  const initialList = await adapter.getEnquiries()
  const stages = new Set(initialList.items.map(item => item.stage))
  for (const stage of ['received', 'in_review', 'documents', 'with_lender', 'sanctioned', 'disbursed', 'closed', 'not_proceeding']) {
    assert.ok(stages.has(stage), `Missing seeded stage ${stage}`)
  }
  assert.ok(initialList.items.some(item => item.action_needed === true))

  // getEnquiry fetches seeded record and 404s on missing id
  const single = await adapter.getEnquiry('CRM-LEAD-2026-00012')
  assert.equal(single.id, 'CRM-LEAD-2026-00012')
  await assert.rejects(() => adapter.getEnquiry('MISSING-1'), err => err.response?.status === 404)

  const baseEnquiry = {
    loan_type: 'Home Loan',
    loan_purpose: 'Purchase - Ready Property',
    amount: 5000000,
    tenure_months: 240,
    city: 'Pune',
    state: 'Maharashtra',
    income_profile: 'Salaried',
    consent: { accepted: true, version: '2026-12' },
  }

  // Mismatched loan_type + loan_purpose rejected
  await assert.rejects(
    () => adapter.createEnquiry({ ...baseEnquiry, loan_type: 'Plot', loan_purpose: 'Renovation' }),
    err => err.response?.status === 417
  )

  // Amount <= 0 and tenure outside 12..360 rejected
  await assert.rejects(
    () => adapter.createEnquiry({ ...baseEnquiry, amount: 0 }),
    err => err.response?.status === 417
  )
  await assert.rejects(
    () => adapter.createEnquiry({ ...baseEnquiry, tenure_months: 6 }),
    err => err.response?.status === 417
  )
  await assert.rejects(
    () => adapter.createEnquiry({ ...baseEnquiry, tenure_months: 361 }),
    err => err.response?.status === 417
  )

  // Unknown referral code rejected, AGT-0042 accepted
  await assert.rejects(
    () => adapter.createEnquiry({ ...baseEnquiry, referral_code: 'BAD-99' }),
    err => err.response?.status === 417 && /Unknown referral code/i.test(err.response?.data?.message)
  )

  const created = await adapter.createEnquiry({ ...baseEnquiry, referral_code: 'AGT-0042' })
  assert.equal(created.stage, 'received')
  assert.ok(created.reference.startsWith('CRM-LEAD-2026-'))

  // 4 seeded open + 1 created = 5 open; creating a 6th open enquiry is rejected
  await assert.rejects(
    () => adapter.createEnquiry(baseEnquiry),
    err => err.response?.status === 417 && /5 open enquiries/i.test(err.response?.data?.message)
  )

  // signUp & requestPasswordReset match contract shapes
  const signUpRes = await adapter.signUp({
    first_name: 'Riya',
    last_name: 'Shah',
    email: 'riya@example.com',
    mobile: '9876543211',
    consent: { accepted: true, version: '2026-12' },
  })
  assert.deepEqual(signUpRes, { status: 'verification_sent' })

  const resetRes = await adapter.requestPasswordReset({ email: 'riya@example.com' })
  assert.equal(resetRes.success, true)

  await adapter.logoutCustomer()
  assert.deepEqual(await adapter.getCurrentCustomer(), { success: false, customer: null })
})
