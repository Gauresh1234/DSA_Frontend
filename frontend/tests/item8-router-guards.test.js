import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createCustomerAuthGuard, sanitizeRedirectPath } from '../src/router/guards.js'
import api, {
  clearCustomerSessionCache,
  getCurrentCustomer,
  getEnquiries,
  loginCustomer,
  logoutCustomer,
} from '../src/services/api.js'
import { logoutCustomerSession } from '../src/services/session.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test('sanitizeRedirectPath allows only safe internal paths and never external URLs or /login', () => {
  assert.equal(sanitizeRedirectPath('/dashboard'), '/dashboard')
  assert.equal(sanitizeRedirectPath('/enquiries/new'), '/enquiries/new')
  assert.equal(sanitizeRedirectPath('/enquiries/5?edit=1#section'), '/enquiries/5?edit=1#section')

  for (const unsafe of [
    '',
    null,
    undefined,
    'dashboard',
    'https://evil.com/dashboard',
    'http://evil.com',
    '//evil.com/dashboard',
    '/\\evil.com',
    '/dashboard\\evil',
    'javascript:alert(1)',
    '/login',
    '/login?next=%2Fdashboard',
    '/dash\r\nboard',
  ]) {
    assert.equal(sanitizeRedirectPath(unsafe), '/dashboard', `Expected fallback for ${String(unsafe)}`)
  }
})

test('createCustomerAuthGuard protects customer routes, avoids duplicate checks, and leaves /dashboards unguarded', async () => {
  let meCalls = 0
  let signedIn = false
  let clearedCount = 0

  const guard = createCustomerAuthGuard({
    fetchCurrentCustomer: async () => {
      meCalls += 1
      if (!signedIn) {
        return { success: false }
      }
      return { success: true, customer: { id: 1, firstName: 'Asha' } }
    },
    clearSessionCache: () => {
      clearedCount += 1
    },
  })

  // Unauthenticated visit to /dashboard redirects to /login with redirect query
  const dashRedirect = await guard({ fullPath: '/dashboard', meta: { requiresCustomerAuth: true }, query: {} })
  assert.deepEqual(dashRedirect, { name: 'Login', query: { redirect: '/dashboard' } })
  assert.equal(meCalls, 1)

  // Subsequent navigation into /login should not re-call /auth/me
  const loginAllow = await guard({ fullPath: '/login?redirect=%2Fdashboard', meta: { guestOnly: true }, query: { redirect: '/dashboard' } })
  assert.equal(loginAllow, true)
  assert.equal(meCalls, 1)

  // Unauthenticated visit to /enquiries/12 preserves internal redirect target
  const detailsRedirect = await guard({ fullPath: '/enquiries/12?tab=docs', meta: { requiresCustomerAuth: true }, query: {} })
  assert.deepEqual(detailsRedirect, { name: 'Login', query: { redirect: '/enquiries/12?tab=docs' } })
  assert.equal(meCalls, 2)

  // Reset skipNextGuestCheck by finishing /login navigation
  await guard({ fullPath: '/login', meta: { guestOnly: true }, query: {} })

  // Authenticated user visiting /login redirects to /dashboard (or safe internal target)
  signedIn = true
  const guestToDashboard = await guard({ fullPath: '/login', meta: { guestOnly: true }, query: {} })
  assert.equal(guestToDashboard, '/dashboard')

  const guestToExternalBlocked = await guard({
    fullPath: '/login?redirect=https://evil.com',
    meta: { guestOnly: true },
    query: { redirect: 'https://evil.com' },
  })
  assert.equal(guestToExternalBlocked, '/dashboard')

  const guestToEnquiry = await guard({
    fullPath: '/login?redirect=%2Fenquiries%2Fnew',
    meta: { guestOnly: true },
    query: { redirect: '/enquiries/new' },
  })
  assert.equal(guestToEnquiry, '/enquiries/new')

  // /dashboards (Frappe DSA analytics) does not trigger the customer guard at all
  const beforeDsa = meCalls
  const dsaResult = await guard({ fullPath: '/dashboards', meta: {}, query: {} })
  assert.equal(dsaResult, true)
  assert.equal(meCalls, beforeDsa)

  // Errors from fetchCurrentCustomer clear cache and redirect to login safely
  const errorGuard = createCustomerAuthGuard({
    fetchCurrentCustomer: async () => {
      const error = new Error('Unauthorized')
      error.response = { status: 401 }
      throw error
    },
    clearSessionCache: () => {
      clearedCount += 1
    },
  })
  const errRedirect = await errorGuard({ fullPath: '/enquiries/new', meta: { requiresCustomerAuth: true }, query: {} })
  assert.deepEqual(errRedirect, { name: 'Login', query: { redirect: '/enquiries/new' } })
  assert.equal(clearedCount, 1)
})

test('getCurrentCustomer caches customer in memory and clears on logout or any 401', async (t) => {
  let meRequests = 0
  let force401Enquiries = false

  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => {
      if (req.url === '/api/csrf-token') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: true, csrfToken: 'csrf-1' }))
        return
      }
      if (req.url === '/api/auth/me') {
        meRequests += 1
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: true, customer: { id: 7, firstName: 'Rohan' } }))
        return
      }
      if (req.url === '/api/auth/login') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: true, customer: { id: 7, firstName: 'Rohan' } }))
        return
      }
      if (req.url === '/api/auth/logout') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: true, message: 'Logged out' }))
        return
      }
      if (req.url === '/api/enquiries') {
        if (force401Enquiries) {
          res.writeHead(401, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ success: false, message: 'Expired session' }))
          return
        }
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: true, enquiries: [] }))
        return
      }
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ success: false }))
    })
  })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  const prevBaseUrl = api.defaults.baseURL
  clearCustomerSessionCache()
  api.defaults.baseURL = `http://127.0.0.1:${address.port}/api`

  t.after(async () => {
    clearCustomerSessionCache()
    api.defaults.baseURL = prevBaseUrl
    await new Promise(resolve => server.close(resolve))
  })

  // First call hits /auth/me; second reuses cache
  const first = await getCurrentCustomer()
  const second = await getCurrentCustomer()
  assert.equal(first.customer.firstName, 'Rohan')
  assert.equal(second.customer.firstName, 'Rohan')
  assert.equal(meRequests, 1)

  // Shared logout clears the in-memory session cache
  const loggedOut = await logoutCustomerSession({ router: { replace: async () => {} } })
  assert.equal(loggedOut.ok, true)
  await getCurrentCustomer()
  assert.equal(meRequests, 2)

  // Any 401 response clears cached session so next guard check hits /auth/me
  force401Enquiries = true
  await assert.rejects(() => getEnquiries(), err => err.response?.status === 401)
  force401Enquiries = false
  await getCurrentCustomer()
  assert.equal(meRequests, 3)

  // Direct logoutCustomer clears cache and loginCustomer warms cache
  await logoutCustomer()
  await loginCustomer({ identifier: 'rohan@example.com', password: 'secret' })
  await getCurrentCustomer()
  assert.equal(meRequests, 3)
})

test('router/index.js configures customer auth guards on customer routes only and LoginView honors safe redirect query', async () => {
  const routerSource = await fs.readFile(path.resolve(__dirname, '../src/router/index.js'), 'utf8')
  const loginSource = await fs.readFile(path.resolve(__dirname, '../src/views/LoginView.vue'), 'utf8')

  assert.match(routerSource, /path:\s*'\/login'[\s\S]*?meta:\s*\{\s*guestOnly:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/dashboard'[\s\S]*?meta:\s*\{\s*requiresCustomerAuth:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/enquiries\/new'[\s\S]*?meta:\s*\{\s*requiresCustomerAuth:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/enquiries\/:id'[\s\S]*?meta:\s*\{\s*requiresCustomerAuth:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/dashboards',\s*name:\s*'DSADashboards',\s*component:/)
  assert.match(routerSource, /router\.beforeEach\(createCustomerAuthGuard\(\)\)/)

  assert.match(loginSource, /sanitizeRedirectPath\(route\.query\.redirect\)/)
})
