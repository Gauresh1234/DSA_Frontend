import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

const {
  default: api,
  TOO_MANY_REQUESTS_MESSAGE,
  addEnquiryDocuments,
  clearCsrfToken,
  createEnquiry,
  getApiErrorMessage,
  getCurrentCustomer,
  getEnquiries,
  loginCustomer,
  logoutCustomer,
  resetPassword,
  resolveApiBaseUrl,
  saveEnquiry,
  sendEnquiryMobileOtp,
  submitEnquiry,
  verifyEnquiryMobileOtp,
  verifyPasswordResetOtp,
} = await import('../src/services/api.js')

test('resolveApiBaseUrl uses VITE_API_BASE_URL, falls back to localhost only in DEV, and fails clearly in production', () => {
  assert.equal(
    resolveApiBaseUrl({ DEV: false, VITE_API_BASE_URL: 'https://api.example.com/api/' }),
    'https://api.example.com/api'
  )
  assert.equal(
    resolveApiBaseUrl({ DEV: true, VITE_API_BASE_URL: '' }),
    'http://localhost:5000/api'
  )
  assert.throws(
    () => resolveApiBaseUrl({ DEV: false, VITE_API_BASE_URL: '' }),
    /VITE_API_BASE_URL/
  )
})

test('api.js caches CSRF token across writes, clears on session changes, retries 403 once, and normalizes 429', async (t) => {
  let csrfCounter = 0
  let currentValidToken = 'token-0'
  const requests = []
  let fail403Remaining = 0
  let nextStatus = null

  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => {
      requests.push({
        method: req.method,
        url: req.url,
        csrf: req.headers['x-csrf-token'],
      })

      if (req.url === '/api/csrf-token') {
        csrfCounter += 1
        currentValidToken = `token-${csrfCounter}`
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: true, csrfToken: currentValidToken }))
        return
      }

      if (nextStatus === 429) {
        nextStatus = null
        res.writeHead(429, { 'content-type': 'text/plain' })
        res.end('Too many requests')
        return
      }

      if (fail403Remaining > 0) {
        fail403Remaining -= 1
        res.writeHead(403, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: false, message: 'Invalid or missing CSRF token.' }))
        return
      }

      if (req.headers['x-csrf-token'] !== currentValidToken) {
        res.writeHead(403, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: false, message: 'Invalid or missing CSRF token.' }))
        return
      }

      res.writeHead(200, { 'content-type': 'application/json' })
      if (req.url.startsWith('/api/enquiries')) {
        res.end(JSON.stringify({ success: true, enquiry: { id: 7 } }))
      } else {
        res.end(JSON.stringify({ success: true }))
      }
    })
  })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const prevBaseURL = api.defaults.baseURL
  api.defaults.baseURL = `http://127.0.0.1:${port}/api`
  clearCsrfToken()

  t.after(async () => {
    clearCsrfToken()
    api.defaults.baseURL = prevBaseURL
    await new Promise(resolve => server.close(resolve))
  })

  // Multiple writes reuse a single cached CSRF token
  await createEnquiry({ formData: {}, currentStep: 0 })
  await saveEnquiry(7, { formData: { amount: '50' }, currentStep: 1 })
  await saveEnquiry(7, { formData: { amount: '60' }, currentStep: 2 })
  assert.equal(csrfCounter, 1)

  // Login clears cached CSRF token
  await loginCustomer({ identifier: 'asha', password: 'secret' })
  await createEnquiry({ formData: {}, currentStep: 0 })
  assert.equal(csrfCounter, 2)

  // Logout clears cached CSRF token
  await logoutCustomer()
  await createEnquiry({ formData: {}, currentStep: 0 })
  assert.equal(csrfCounter, 3)

  // verifyPasswordResetOtp clears cached CSRF token
  await verifyPasswordResetOtp({ email: 'asha@example.com', otp: '123456' })
  await resetPassword({ newPassword: 'ValidPassword123!' })
  assert.equal(csrfCounter, 4)

  // ResetPassword also clears cached CSRF token
  await createEnquiry({ formData: {}, currentStep: 0 })
  assert.equal(csrfCounter, 5)

  // On 403, fetches a new token and retries once
  fail403Remaining = 1
  const beforeRetryCount = csrfCounter
  const retried = await saveEnquiry(7, { formData: { amount: '70' }, currentStep: 2 })
  assert.equal(retried.id, 7)
  assert.equal(csrfCounter, beforeRetryCount + 1)

  // If retry ALSO gets 403, does not retry a second time
  fail403Remaining = 5
  const beforeDoubleFailCount = csrfCounter
  await assert.rejects(
    () => saveEnquiry(7, { formData: { amount: '80' }, currentStep: 2 }),
    (err) => err.response?.status === 403
  )
  assert.equal(csrfCounter, beforeDoubleFailCount + 1)

  // 429 without JSON message is normalized to TOO_MANY_REQUESTS_MESSAGE
  nextStatus = 429
  await assert.rejects(
    () => saveEnquiry(7, { formData: { amount: '90' }, currentStep: 2 }),
    (err) => {
      assert.equal(err.response?.status, 429)
      assert.equal(getApiErrorMessage(err, 'Fallback'), TOO_MANY_REQUESTS_MESSAGE)
      assert.equal(err.response?.data?.message, TOO_MANY_REQUESTS_MESSAGE)
      return true
    }
  )
})

test('full application flow via api.js uses well under 40 API calls', async (t) => {
  let callCount = 0
  let csrfCalls = 0
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => {
      callCount += 1
      if (req.url === '/api/csrf-token') {
        csrfCalls += 1
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ success: true, csrfToken: `tok-${csrfCalls}` }))
        return
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      if (req.url === '/api/auth/me') {
        res.end(JSON.stringify({ success: true, customer: { id: 1 } }))
      } else if (req.url === '/api/enquiries' && req.method === 'GET') {
        res.end(JSON.stringify({ success: true, enquiries: [] }))
      } else if (req.url.startsWith('/api/enquiries')) {
        res.end(JSON.stringify({ success: true, enquiry: { id: 1, formData: {} } }))
      } else {
        res.end(JSON.stringify({ success: true }))
      }
    })
  })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const prevBaseURL = api.defaults.baseURL
  api.defaults.baseURL = `http://127.0.0.1:${port}/api`
  clearCsrfToken()

  t.after(async () => {
    clearCsrfToken()
    api.defaults.baseURL = prevBaseURL
    await new Promise(resolve => server.close(resolve))
  })

  await loginCustomer({ identifier: 'asha', password: 'pw' })
  await getCurrentCustomer()
  await getEnquiries()
  await createEnquiry({ formData: { product: 'Home loan', mobile: '9876543210' }, currentStep: 0 })
  await sendEnquiryMobileOtp(1)
  await saveEnquiry(1, { formData: { product: 'Home loan', mobile: '9876543210' }, currentStep: 1 })
  await verifyEnquiryMobileOtp(1, '123456')
  for (let step = 2; step <= 9; step += 1) {
    const payload = { formData: { product: 'Home loan' }, currentStep: step }
    if (step === 7) payload.documents = [{ name: 'doc.pdf', size: 1024, dataUrl: 'data:application/pdf;base64,AAAA' }]
    await saveEnquiry(1, payload)
  }
  await submitEnquiry(1)
  await addEnquiryDocuments(1, [{ name: 'extra.pdf', size: 512, dataUrl: 'data:application/pdf;base64,AAAA' }])
  await logoutCustomer()

  assert.equal(csrfCalls, 2) // 1 before login, 1 after login cleared token
  assert.ok(callCount < 40, `Expected < 40 API calls, got ${callCount}`)
})
