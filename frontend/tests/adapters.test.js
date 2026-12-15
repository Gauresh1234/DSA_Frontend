import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import api, {
  BackendNotAvailableError,
  getApiAdapter,
  getApiErrorMessage,
  resolveApiAdapterName,
} from '../src/services/api.js'
import expressAdapter from '../src/services/adapters/expressAdapter.js'
import frappeAdapter, { createFrappeAdapter } from '../src/services/adapters/frappeAdapter.js'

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

test('resolveApiAdapterName and getApiAdapter default to express and support frappe cleanly', () => {
  assert.equal(resolveApiAdapterName({}), 'express')
  assert.equal(resolveApiAdapterName({ VITE_API_ADAPTER: '' }), 'express')
  assert.equal(resolveApiAdapterName({ VITE_API_ADAPTER: 'Express' }), 'express')
  assert.equal(resolveApiAdapterName({ VITE_API_ADAPTER: ' frappe ' }), 'frappe')

  assert.throws(
    () => resolveApiAdapterName({ VITE_API_ADAPTER: 'custom' }),
    /VITE_API_ADAPTER/
  )

  assert.equal(getApiAdapter('express'), expressAdapter)
  assert.equal(getApiAdapter('frappe'), frappeAdapter)
  assert.ok(api)
})

test('frappeAdapter implements only login, logout, and get_logged_user with csrf_token cookie + X-Frappe-CSRF-Token', async () => {
  const calls = []
  let loggedInUser = 'Guest'

  const adapter = createFrappeAdapter({
    siteUrl: 'https://dsa.example.com/',
    getCookie: () => 'sid=abc; csrf_token=frappe-csrf-42',
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      const pathname = new URL(url).pathname
      if (pathname === '/api/method/login') {
        loggedInUser = 'rohan@example.com'
        return new Response(
          JSON.stringify({ message: 'Logged In', full_name: 'Rohan Patel' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (pathname === '/api/method/frappe.auth.get_logged_user') {
        return new Response(
          JSON.stringify({ message: loggedInUser }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (pathname === '/api/method/logout') {
        loggedInUser = 'Guest'
        return new Response(
          JSON.stringify({}),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response('{}', { status: 404 })
    },
  })

  // Before login -> Guest returns unauthenticated
  const guestSession = await adapter.getCurrentCustomer()
  assert.deepEqual(guestSession, { success: false, customer: null })

  // Login uses POST /api/method/login with usr/pwd and X-Frappe-CSRF-Token header
  const loginRes = await adapter.loginCustomer({
    identifier: 'rohan@example.com',
    password: 'SecretPassword123!',
  })
  assert.equal(loginRes.success, true)
  assert.equal(loginRes.customer.firstName, 'Rohan')
  assert.equal(calls[1].url, 'https://dsa.example.com/api/method/login')
  assert.equal(calls[1].init.method, 'POST')
  assert.equal(calls[1].init.headers['X-Frappe-CSRF-Token'], 'frappe-csrf-42')
  assert.deepEqual(JSON.parse(calls[1].init.body), {
    usr: 'rohan@example.com',
    pwd: 'SecretPassword123!',
  })

  // getCurrentCustomer fetches frappe.auth.get_logged_user once and caches in memory
  const me1 = await adapter.getCurrentCustomer()
  const me2 = await adapter.getCurrentCustomer()
  assert.equal(me1.success, true)
  assert.equal(me1.customer.id, 'rohan@example.com')
  assert.equal(me2.customer.id, 'rohan@example.com')
  assert.equal(
    calls.filter(c => c.url.endsWith('/api/method/frappe.auth.get_logged_user')).length,
    2
  )

  // logoutCustomer calls /api/method/logout with CSRF header and clears cached session
  const logoutRes = await adapter.logoutCustomer()
  assert.equal(logoutRes.success, true)
  const logoutCall = calls.at(-1)
  assert.equal(logoutCall.url, 'https://dsa.example.com/api/method/logout')
  assert.equal(logoutCall.init.method, 'POST')
  assert.equal(logoutCall.init.headers['X-Frappe-CSRF-Token'], 'frappe-csrf-42')

  const afterLogout = await adapter.getCurrentCustomer()
  assert.deepEqual(afterLogout, { success: false, customer: null })
})

test('frappeAdapter throws BackendNotAvailableError naming the missing backend method for unimplemented portal calls', async () => {
  const unsupportedCalls = [
    () => frappeAdapter.getSecurityQuestions(),
    () => frappeAdapter.getCaptcha(),
    () => frappeAdapter.registerCustomer({}),
    () => frappeAdapter.verifyRegistrationOtp({}),
    () => frappeAdapter.resendRegistrationOtp({}),
    () => frappeAdapter.requestPasswordReset({}),
    () => frappeAdapter.verifyPasswordResetOtp({}),
    () => frappeAdapter.resetPassword({}),
    () => frappeAdapter.getEnquiries(),
    () => frappeAdapter.getEnquiry(1),
    () => frappeAdapter.createEnquiry({}),
    () => frappeAdapter.saveEnquiry(1, {}),
    () => frappeAdapter.submitEnquiry(1),
    () => frappeAdapter.sendEnquiryMobileOtp(1),
    () => frappeAdapter.verifyEnquiryMobileOtp(1, '123456'),
    () => frappeAdapter.resendEnquiryMobileOtp(1),
    () => frappeAdapter.addEnquiryDocuments(1, []),
    () => frappeAdapter.addEnquiryReply(1, 'hi'),
  ]

  for (const invoke of unsupportedCalls) {
    let caught = null
    try {
      await invoke()
    } catch (error) {
      caught = error
    }
    assert.ok(caught instanceof BackendNotAvailableError)
    assert.equal(caught.code, 'BACKEND_NOT_AVAILABLE')
    assert.ok(caught.missingMethod.length > 0)
    assert.ok(caught.message.includes(caught.missingMethod))
    assert.equal(getApiErrorMessage(caught, 'Fallback'), caught.message)
  }
})

test('frappeAdapter does not fail open on HTML 200, empty JSON {}, Guest, non-string payloads, or 403', async () => {
  const htmlHeaders = { 'Content-Type': 'text/html' }
  const jsonHeaders = { 'Content-Type': 'application/json' }

  // HTML 200 on getCurrentCustomer throws 502 unexpected response and never caches
  const htmlMeAdapter = createFrappeAdapter({
    siteUrl: 'https://dsa.example.com',
    fetchImpl: async () => new Response('<!doctype html><html><body>Vite</body></html>', { status: 200, headers: htmlHeaders }),
  })
  await assert.rejects(
    () => htmlMeAdapter.getCurrentCustomer(),
    err => err.response?.status === 502 && err.message === 'Unexpected response from the server. Check the Frappe site URL.'
  )

  // HTML 200 on loginCustomer throws 502 unexpected response
  await assert.rejects(
    () => htmlMeAdapter.loginCustomer({ identifier: 'agent@example.com', password: 'secret' }),
    err => err.response?.status === 502 && err.message === 'Unexpected response from the server. Check the Frappe site URL.'
  )

  // Empty JSON {} on getCurrentCustomer returns unauthenticated and never caches
  let emptyMeCalls = 0
  const emptyJsonAdapter = createFrappeAdapter({
    siteUrl: 'https://dsa.example.com',
    fetchImpl: async () => {
      emptyMeCalls += 1
      return new Response(JSON.stringify({}), { status: 200, headers: jsonHeaders })
    },
  })
  assert.deepEqual(await emptyJsonAdapter.getCurrentCustomer(), { success: false, customer: null })
  assert.deepEqual(await emptyJsonAdapter.getCurrentCustomer(), { success: false, customer: null })
  assert.equal(emptyMeCalls, 2)

  // Empty JSON {} on loginCustomer throws 502 unexpected response
  await assert.rejects(
    () => emptyJsonAdapter.loginCustomer({ identifier: 'agent@example.com', password: 'secret' }),
    err => err.response?.status === 502 && err.message === 'Unexpected response from the server. Check the Frappe site URL.'
  )

  // Non-string message on getCurrentCustomer returns unauthenticated and is not cached
  const objectMsgAdapter = createFrappeAdapter({
    siteUrl: 'https://dsa.example.com',
    fetchImpl: async () => new Response(JSON.stringify({ message: { nested: true } }), { status: 200, headers: jsonHeaders }),
  })
  assert.deepEqual(await objectMsgAdapter.getCurrentCustomer(), { success: false, customer: null })

  // {"message":"Guest"} returns unauthenticated
  const guestAdapter = createFrappeAdapter({
    siteUrl: 'https://dsa.example.com',
    fetchImpl: async () => new Response(JSON.stringify({ message: 'Guest' }), { status: 200, headers: jsonHeaders }),
  })
  assert.deepEqual(await guestAdapter.getCurrentCustomer(), { success: false, customer: null })

  // 403 rejects with response.status 403 and does not leave a cached user
  const forbiddenAdapter = createFrappeAdapter({
    siteUrl: 'https://dsa.example.com',
    fetchImpl: async () => new Response(JSON.stringify({ message: 'Not permitted' }), { status: 403, headers: jsonHeaders }),
  })
  await assert.rejects(() => forbiddenAdapter.getCurrentCustomer(), err => err.response?.status === 403)

  // Only a real user string {"message":"agent@example.com"} and string login succeed
  const realAdapter = createFrappeAdapter({
    siteUrl: 'https://dsa.example.com',
    fetchImpl: async (url) => {
      const pathName = new URL(url).pathname
      if (pathName === '/api/method/login') {
        return new Response(JSON.stringify({ message: 'Logged In', full_name: 'Agent One' }), { status: 200, headers: jsonHeaders })
      }
      return new Response(JSON.stringify({ message: 'agent@example.com' }), { status: 200, headers: jsonHeaders })
    },
  })
  const loginRes = await realAdapter.loginCustomer({ identifier: 'agent@example.com', password: 'secret' })
  assert.equal(loginRes.success, true)
  const meRes = await realAdapter.getCurrentCustomer()
  assert.equal(meRes.success, true)
  assert.equal(meRes.customer.id, 'agent@example.com')
})
