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
  readMinimalEnquiryDraft,
  saveMinimalEnquiryDraft,
} = await import('../src/services/session.js')

test('readMinimalEnquiryDraft deletes old drafts containing personal data', () => {
  localStorage.clear()
  localStorage.setItem(ENQUIRY_DRAFT_STORAGE_KEY, JSON.stringify({
    id: '42',
    currentStep: 4,
    form: {
      firstName: 'Asha',
      mobile: '9876543210',
      email: 'asha@example.com',
      documents: 'ABCDE1234F',
      income: '120000',
    },
  }))

  const draft = readMinimalEnquiryDraft()
  assert.equal(draft, null)
  assert.equal(localStorage.getItem(ENQUIRY_DRAFT_STORAGE_KEY), null)
})

test('saveMinimalEnquiryDraft stores only enquiry id and currentStep', () => {
  localStorage.clear()
  saveMinimalEnquiryDraft({ id: 99, currentStep: 3, mobile: '9999999999', pan: 'ABCDE1234F' })

  const stored = JSON.parse(localStorage.getItem(ENQUIRY_DRAFT_STORAGE_KEY))
  assert.deepEqual(stored, { id: '99', currentStep: 3 })
  assert.deepEqual(readMinimalEnquiryDraft(), { id: '99', currentStep: 3 })
})

test('logoutCustomerSession cancels autosave, logs out, clears storage, and redirects', async () => {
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
      const err = new Error('Server Error')
      err.response = { status: 500, data: { message: 'Unable to log out right now.' } }
      throw err
    },
  })

  assert.equal(result.ok, false)
  assert.equal(result.message, 'Unable to log out right now.')
  assert.equal(redirected, false)
  assert.notEqual(localStorage.getItem(ENQUIRY_DRAFT_STORAGE_KEY), null)
  clearCustomerStorage()
})
