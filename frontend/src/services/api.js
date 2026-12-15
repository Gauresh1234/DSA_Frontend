import axios from 'axios'

export const TOO_MANY_REQUESTS_MESSAGE = 'Too many requests, please wait a few minutes.'

const SAFE_METHODS = new Set(['get', 'head', 'options'])

const DEV_API_BASE_URL = 'http://localhost:5000/api'

export function resolveApiBaseUrl(env = import.meta?.env) {
  const configured = typeof env?.VITE_API_BASE_URL === 'string'
    ? env.VITE_API_BASE_URL.trim().replace(/\/+$/, '')
    : ''
  if (configured) return configured
  if (env?.DEV) return DEV_API_BASE_URL
  if (!env) return DEV_API_BASE_URL
  throw new Error('VITE_API_BASE_URL is not configured. Set VITE_API_BASE_URL before building for production.')
}

function tryInitialBaseUrl() {
  try {
    return resolveApiBaseUrl()
  } catch {
    return ''
  }
}

const api = axios.create({
  baseURL: tryInitialBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

let cachedCsrfToken = null
let csrfTokenPromise = null
let cachedCustomerResponse = null
let customerSessionPromise = null

export function clearCsrfToken() {
  cachedCsrfToken = null
  csrfTokenPromise = null
}

export function setCachedCustomerSession(customer) {
  cachedCustomerResponse = customer ? { success: true, customer } : null
  customerSessionPromise = null
}

export function clearCustomerSessionCache() {
  cachedCustomerResponse = null
  customerSessionPromise = null
}

function setCsrfHeader(config, token) {
  if (config.headers && typeof config.headers.set === 'function') {
    config.headers.set('X-CSRF-Token', token)
  } else {
    config.headers = {
      ...(config.headers || {}),
      'X-CSRF-Token': token,
    }
  }
}

export async function getCsrfToken({ forceRefresh = false } = {}) {
  if (forceRefresh) {
    cachedCsrfToken = null
  }
  if (cachedCsrfToken) {
    return cachedCsrfToken
  }
  if (!csrfTokenPromise) {
    csrfTokenPromise = api
      .get('/csrf-token')
      .then((response) => {
        cachedCsrfToken = response.data.csrfToken
        return cachedCsrfToken
      })
      .finally(() => {
        csrfTokenPromise = null
      })
  }
  return csrfTokenPromise
}

api.interceptors.request.use(async (config) => {
  if (!config.baseURL && !api.defaults.baseURL) {
    const err = new Error('VITE_API_BASE_URL is not configured. Set VITE_API_BASE_URL before building for production.')
    err.code = 'MISSING_API_BASE_URL'
    throw err
  }
  const method = String(config.method || 'get').toLowerCase()
  if (SAFE_METHODS.has(method) || config._skipCsrf) {
    return config
  }
  const token = await getCsrfToken()
  setCsrfHeader(config, token)
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalConfig = error?.config
    const status = error?.response?.status
    const method = String(originalConfig?.method || 'get').toLowerCase()

    if (
      status === 403 &&
      originalConfig &&
      !originalConfig._csrfRetried &&
      !SAFE_METHODS.has(method)
    ) {
      originalConfig._csrfRetried = true
      const freshToken = await getCsrfToken({ forceRefresh: true })
      setCsrfHeader(originalConfig, freshToken)
      return api.request(originalConfig)
    }

    if (status === 401) {
      clearCustomerSessionCache()
    }

    if (status === 429) {
      if (!error.response.data || typeof error.response.data !== 'object') {
        error.response.data = {
          success: false,
          message: TOO_MANY_REQUESTS_MESSAGE,
        }
      } else if (!error.response.data.message) {
        error.response.data.message = TOO_MANY_REQUESTS_MESSAGE
      }
    }

    return Promise.reject(error)
  }
)

export function getApiErrorMessage(error, fallback) {
  if (error?.code === 'MISSING_API_BASE_URL') return error.message
  if (!error?.response) return fallback
  if (error.response.status === 429) {
    return error.response.data?.message || TOO_MANY_REQUESTS_MESSAGE
  }
  return error.response.data?.message || fallback
}

export async function getSecurityQuestions() {
  const response = await api.get('/security-questions')
  return response.data
}

export async function verifyRegistrationOtp(data) {
  const response = await api.post('/otp/verify', data)
  return response.data
}

export async function resendRegistrationOtp(data) {
  const response = await api.post('/otp/resend-registration', data)
  return response.data
}

export async function loginCustomer(data) {
  const response = await api.post('/auth/login', data)
  if (response.data?.success) {
    clearCsrfToken()
    if (response.data.customer) {
      setCachedCustomerSession(response.data.customer)
    } else {
      clearCustomerSessionCache()
    }
  }
  return response.data
}

// Password reset: request a code, verify it, then set the new password.
// verify-reset-otp regenerates the session and reset-password destroys it,
// so both clear the cached CSRF token afterward.
export async function requestPasswordReset(data) {
  const response = await api.post('/auth/forgot-password', data)
  return response.data
}

export async function verifyPasswordResetOtp(data) {
  const response = await api.post('/auth/verify-reset-otp', data)
  if (response.data?.success) {
    clearCsrfToken()
  }
  return response.data
}

export async function resetPassword(data) {
  const response = await api.post('/auth/reset-password', data)
  if (response.data?.success) {
    clearCsrfToken()
    clearCustomerSessionCache()
  }
  return response.data
}

// Returns { success, customer } for the signed-in customer; 401 when the
// session is missing or no longer valid. Result is cached in memory until
// logout or any 401 response.
export async function getCurrentCustomer({ forceRefresh = false } = {}) {
  if (forceRefresh) {
    cachedCustomerResponse = null
  }
  if (cachedCustomerResponse) {
    return cachedCustomerResponse
  }
  if (!customerSessionPromise) {
    customerSessionPromise = api
      .get('/auth/me')
      .then((response) => {
        if (response.data?.success && response.data?.customer) {
          cachedCustomerResponse = response.data
        } else {
          cachedCustomerResponse = null
        }
        return response.data
      })
      .catch((error) => {
        cachedCustomerResponse = null
        throw error
      })
      .finally(() => {
        customerSessionPromise = null
      })
  }
  return customerSessionPromise
}

export async function logoutCustomer() {
  try {
    const response = await api.post('/auth/logout', {})
    return response.data
  } finally {
    clearCsrfToken()
    clearCustomerSessionCache()
  }
}

export async function getEnquiries() {
  const response = await api.get('/enquiries')
  return response.data.enquiries
}

export async function getEnquiry(id) {
  const response = await api.get(`/enquiries/${encodeURIComponent(id)}`)
  return response.data.enquiry
}

export async function createEnquiry(data) {
  const response = await api.post('/enquiries', data)
  return response.data.enquiry
}

export async function saveEnquiry(id, data) {
  const response = await api.patch(`/enquiries/${encodeURIComponent(id)}`, data)
  return response.data.enquiry
}

export async function submitEnquiry(id) {
  const response = await api.post(`/enquiries/${encodeURIComponent(id)}/submit`, {})
  return response.data.enquiry
}

export async function sendEnquiryMobileOtp(id) {
  const response = await api.post(`/enquiries/${encodeURIComponent(id)}/send-otp`, {})
  return response.data
}

export async function verifyEnquiryMobileOtp(id, otp) {
  const response = await api.post(`/enquiries/${encodeURIComponent(id)}/verify-otp`, { otp })
  return response.data
}

export async function resendEnquiryMobileOtp(id) {
  const response = await api.post(`/enquiries/${encodeURIComponent(id)}/resend-otp`, {})
  return response.data
}

export async function addEnquiryDocuments(id, documents) {
  const response = await api.post(`/enquiries/${encodeURIComponent(id)}/documents`, {
    documents: Array.isArray(documents) ? documents : [documents],
  })
  return response.data.enquiry
}

export async function addEnquiryReply(id, message) {
  const response = await api.post(`/enquiries/${encodeURIComponent(id)}/replies`, { message })
  return response.data.enquiry
}

export async function getCaptcha() {
  const response = await api.get('/captcha/generate')
  return response.data
}

export async function registerCustomer(data) {
  const response = await api.post('/register', data)
  return response.data
}

export default api
