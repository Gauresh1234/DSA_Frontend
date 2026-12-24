import { BackendNotAvailableError } from './errors.js'

const API_BASE = '/api'

export function createExpressAdapter({ fetchImpl } = {}) {
  const request = fetchImpl || globalThis.fetch

  let csrfToken = ''
  let cachedCustomer = null
  let customerPromise = null

  function clearCsrfToken() {
    csrfToken = ''
  }

  function clearCustomerSessionCache() {
    cachedCustomer = null
    customerPromise = null
  }

  function setCachedCustomerSession(customer) {
    cachedCustomer = customer
      ? { success: true, customer }
      : null
    customerPromise = null
  }

  async function getCsrfToken() {
    if (csrfToken) return csrfToken

    const response = await request(`${API_BASE}/csrf-token`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })

    const data = await response.json()

    if (!response.ok || !data.csrfToken) {
      throw new Error(data.message || 'Unable to initialize secure session.')
    }

    csrfToken = data.csrfToken
    return csrfToken
  }

  async function apiRequest(path, options = {}) {
    const method = options.method || 'GET'
    const headers = {
      Accept: 'application/json',
      ...(options.headers || {}),
    }

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }

    if (method !== 'GET' && !options.skipCsrf) {
      headers['x-csrf-token'] = await getCsrfToken()
    }

    let response

    try {
      response = await request(`${API_BASE}${path}`, {
        method,
        credentials: 'include',
        headers,
        body: options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
      })
    } catch {
      throw new BackendNotAvailableError(
        'Unable to connect to the FinConnect backend. Make sure the Express server is running.'
      )
    }

    let data = {}

    try {
      data = await response.json()
    } catch {
      data = {}
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        clearCustomerSessionCache()
        clearCsrfToken()
      }

      const error = new Error(
        data.message || `Request failed (${response.status}).`
      )

      error.response = {
        status: response.status,
        data,
      }

      throw error
    }

    return data
  }

  async function getSecurityQuestions() {
    return apiRequest('/security-questions')
  }

  async function getCaptcha() {
    return apiRequest('/captcha/generate')
  }

  async function registerCustomer(data) {
    return apiRequest('/register', {
      method: 'POST',
      body: data,
    })
  }

  async function verifyRegistrationOtp(data) {
    return apiRequest('/otp/verify', {
      method: 'POST',
      body: data,
    })
  }

  async function resendRegistrationOtp(data) {
    return apiRequest('/otp/resend-registration', {
      method: 'POST',
      body: data,
    })
  }

  async function loginCustomer(data) {
    clearCustomerSessionCache()

    const result = await apiRequest('/auth/login', {
      method: 'POST',
      body: data,
    })

    if (result.success) {
      setCachedCustomerSession(result.customer)
    }

    return result
  }

  async function getCurrentCustomer({ forceRefresh = false } = {}) {
    if (!forceRefresh && cachedCustomer) {
      return cachedCustomer
    }

    if (!forceRefresh && customerPromise) {
      return customerPromise
    }

    customerPromise = apiRequest('/auth/me')
      .then(result => {
        cachedCustomer = {
          success: true,
          customer: result.customer,
        }
        return cachedCustomer
      })
      .catch(error => {
        cachedCustomer = null

        if (error.response?.status === 401 ||
            error.response?.status === 403) {
          return { success: false, customer: null }
        }

        throw error
      })
      .finally(() => {
        customerPromise = null
      })

    return customerPromise
  }

  async function logoutCustomer() {
    try {
      return await apiRequest('/auth/logout', {
        method: 'POST',
        body: {},
      })
    } finally {
      clearCustomerSessionCache()
      clearCsrfToken()
    }
  }

  async function requestPasswordReset(data) {
    return apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: data,
    })
  }

  async function verifyPasswordResetOtp(data) {
    return apiRequest('/auth/verify-reset-otp', {
      method: 'POST',
      body: data,
    })
  }

  async function resetPassword(data) {
    return apiRequest('/auth/reset-password', {
      method: 'POST',
      body: data,
    })
  }

  async function getEnquiries() {
    const result = await apiRequest('/enquiries')
    return { items: result.enquiries || [] }
  }

  async function getEnquiry(id) {
    const result = await apiRequest(`/enquiries/${encodeURIComponent(id)}`)
    return result.enquiry
  }

  async function createEnquiry(payload) {
    throw new Error(
      'The enquiry wizard needs to be aligned with the Express draft, mobile verification and submission workflow before this operation can be enabled.'
    )
  }

  return {
    getSecurityQuestions,
    getCaptcha,
    registerCustomer,
    verifyRegistrationOtp,
    resendRegistrationOtp,
    loginCustomer,
    getCurrentCustomer,
    logoutCustomer,
    requestPasswordReset,
    verifyPasswordResetOtp,
    resetPassword,
    createEnquiry,
    getEnquiries,
    getEnquiry,
    clearCsrfToken,
    clearCustomerSessionCache,
    setCachedCustomerSession,
  }
}

export const expressAdapter = createExpressAdapter()

export default expressAdapter
