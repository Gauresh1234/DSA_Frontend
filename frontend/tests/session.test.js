import test from 'node:test'
import assert from 'node:assert/strict'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
    removeItem(key) {
      store.delete(key)
    },
    clear() {
      store.clear()
    },
  }
}

globalThis.localStorage = createMemoryStorage()
globalThis.sessionStorage = createMemoryStorage()

const {
  ENQUIRY_DRAFT_STORAGE_KEY,
  REGISTRATION_EMAIL_STORAGE_KEY,
  clearCustomerStorage,
  logoutCustomerSession,
} = await import('../src/services/session.js')

test('clearCustomerStorage removes any legacy draft or registration storage keys', () => {
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem(ENQUIRY_DRAFT_STORAGE_KEY, JSON.stringify({ id: '42', currentStep: 4 }))
  sessionStorage.setItem(REGISTRATION_EMAIL_STORAGE_KEY, 'asha@example.com')

  clearCustomerStorage()

  assert.equal(localStorage.getItem(ENQUIRY_DRAFT_STORAGE_KEY), null)
  assert.equal(sessionStorage.getItem(REGISTRATION_EMAIL_STORAGE_KEY), null)
})

test('logoutCustomerSession clears storage and redirects on success', async () => {
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem(ENQUIRY_DRAFT_STORAGE_KEY, JSON.stringify({ id: '12', currentStep: 2 }))
  sessionStorage.setItem(REGISTRATION_EMAIL_STORAGE_KEY, 'customer@example.com')

  let cancelled = false
  let redirectedTo = null
  let logoutCalls = 0
  const router = {
    async replace(target) {
      redirectedTo = target
    },
  }

  const result = await logoutCustomerSession({
    router,
    beforeLogout: () => { cancelled = true },
    logoutFn: async () => { logoutCalls += 1 },
  })

  assert.deepEqual(result, { ok: true })
  assert.equal(cancelled, true)
  assert.equal(logoutCalls, 1)
  assert.equal(localStorage.getItem(ENQUIRY_DRAFT_STORAGE_KEY), null)
  assert.equal(sessionStorage.getItem(REGISTRATION_EMAIL_STORAGE_KEY), null)
  assert.deepEqual(redirectedTo, { name: 'Login' })
})

test('logoutCustomerSession treats 401 as already logged out', async () => {
  localStorage.setItem(ENQUIRY_DRAFT_STORAGE_KEY, JSON.stringify({ id: '15', currentStep: 1 }))
  sessionStorage.setItem(REGISTRATION_EMAIL_STORAGE_KEY, 'customer@example.com')

  let redirectedTo = null
  const router = {
    async replace(target) {
      redirectedTo = target
    },
  }

  const result = await logoutCustomerSession({
    router,
    logoutFn: async () => {
      const err = new Error('Unauthorized')
      err.response = { status: 401 }
      throw err
    },
  })

  assert.deepEqual(result, { ok: true })
  assert.equal(localStorage.getItem(ENQUIRY_DRAFT_STORAGE_KEY), null)
  assert.equal(sessionStorage.getItem(REGISTRATION_EMAIL_STORAGE_KEY), null)
  assert.deepEqual(redirectedTo, { name: 'Login' })
})

test('logoutCustomerSession returns error and keeps page when logout fails with 500', async () => {
  localStorage.setItem(ENQUIRY_DRAFT_STORAGE_KEY, JSON.stringify({ id: '15', currentStep: 1 }))
  let redirected = false
  const router = {
    async replace() {
      redirected = true
    },
  }

  const result = await logoutCustomerSession({
    router,
    logoutFn: async () => {
      const err = new Error('Server error')
      err.response = { status: 500, data: { message: 'Could not log out right now.' } }
      throw err
    },
  })

  assert.deepEqual(result, { ok: false, message: 'Could not log out right now.' })
  assert.equal(redirected, false)
  assert.ok(localStorage.getItem(ENQUIRY_DRAFT_STORAGE_KEY))
})
