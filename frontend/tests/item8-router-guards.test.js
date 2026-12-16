import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createCustomerAuthGuard, sanitizeRedirectPath } from '../src/router/guards.js'
import { createFrappeAdapter } from '../src/services/adapters/frappeAdapter.js'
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

test('getCurrentCustomer caches customer in memory and clears on logout or any 401', async () => {
  let meRequests = 0
  let force401 = false
  let signedIn = true

  const adapter = createFrappeAdapter({
    siteUrl: 'https://dsaloan.local',
    fetchImpl: async (url) => {
      const pathname = new URL(url).pathname
      if (pathname.endsWith('customer_portal.me')) {
        meRequests += 1
        if (force401 || !signedIn) {
          return new Response(JSON.stringify({ message: 'Not logged in' }), { status: 401 })
        }
        return new Response(
          JSON.stringify({
            message: {
              email: 'rohan@example.com',
              first_name: 'Rohan',
              last_name: 'Patel',
              mobile: '9876543210',
              csrf_token: 'tok-1',
            },
          }),
          { status: 200 }
        )
      }
      if (pathname === '/api/method/login') {
        signedIn = true
        return new Response(JSON.stringify({ message: 'Logged In' }), { status: 200 })
      }
      if (pathname === '/api/method/logout') {
        signedIn = false
        return new Response(JSON.stringify({}), { status: 200 })
      }
      if (pathname.endsWith('customer_portal.my_enquiries')) {
        if (force401) {
          return new Response(JSON.stringify({ message: 'Expired session' }), { status: 401 })
        }
        return new Response(JSON.stringify({ message: { items: [] } }), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    },
  })

  // First call hits me; second reuses cache
  const first = await adapter.getCurrentCustomer()
  const second = await adapter.getCurrentCustomer()
  assert.equal(first.customer.firstName, 'Rohan')
  assert.equal(second.customer.firstName, 'Rohan')
  assert.equal(meRequests, 1)

  // Shared logout clears session state and triggers fresh me check
  const loggedOut = await logoutCustomerSession({
    router: { replace: async () => {} },
    logoutFn: () => adapter.logoutCustomer(),
  })
  assert.equal(loggedOut.ok, true)
  const afterLogout = await adapter.getCurrentCustomer()
  assert.equal(afterLogout.success, false)
  assert.equal(meRequests, 2)

  // Log back in (loginCustomer warms me cache)
  await adapter.loginCustomer({ identifier: 'rohan@example.com', password: 'secret' })
  assert.equal(meRequests, 3)

  // Any 401 response clears cached session so next check hits me
  force401 = true
  await assert.rejects(() => adapter.getEnquiries(), err => err.response?.status === 401)
  force401 = false
  await adapter.getCurrentCustomer()
  assert.equal(meRequests, 4)
})

test('router/index.js configures customer auth guards on customer routes only and LoginView honors safe redirect query', async () => {
  const routerSource = await fs.readFile(path.resolve(__dirname, '../src/router/index.js'), 'utf8')
  const loginSource = await fs.readFile(path.resolve(__dirname, '../src/views/LoginView.vue'), 'utf8')

  assert.match(routerSource, /path:\s*'\/login'[\s\S]*?meta:\s*\{\s*guestOnly:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/dashboard'[\s\S]*?meta:\s*\{\s*requiresCustomerAuth:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/enquiries\/new'[\s\S]*?meta:\s*\{\s*requiresCustomerAuth:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/enquiries\/:id'[\s\S]*?meta:\s*\{\s*requiresCustomerAuth:\s*true\s*\}/)
  assert.match(routerSource, /path:\s*'\/dashboards',\s*name:\s*'DSADashboards',\s*component:/)
  assert.match(routerSource, /createWebHistory\(import\.meta\.env\.BASE_URL\)/)
  assert.match(routerSource, /router\.beforeEach\(createCustomerAuthGuard\(\)\)/)

  assert.match(loginSource, /sanitizeRedirectPath\(route\.query\.redirect\)/)
})
