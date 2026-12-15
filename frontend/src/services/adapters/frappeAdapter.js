import { BackendNotAvailableError } from './errors.js'

function readCsrfCookie(cookieHeader) {
  const source = typeof cookieHeader === 'string'
    ? cookieHeader
    : (typeof document !== 'undefined' ? document.cookie : '')
  const match = String(source || '').match(/(?:^|;\s*)csrf_token=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

function defaultSiteUrl(env = import.meta.env) {
  const configured = typeof env?.VITE_FRAPPE_SITE_URL === 'string'
    ? env.VITE_FRAPPE_SITE_URL.trim().replace(/\/+$/, '')
    : ''
  if (configured) return configured
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '')
  }
  return ''
}

function buildHttpError(status, message, data) {
  const err = new Error(message)
  err.response = {
    status,
    data: {
      success: false,
      message,
      ...(data && typeof data === 'object' ? data : {}),
    },
  }
  return err
}

function buildCustomerFromUser(userId, fullName = '') {
  const cleanId = String(userId || '').trim()
  const display = String(fullName || '').trim()
  const parts = display ? display.split(/\s+/) : [cleanId.split('@')[0] || 'User']
  return {
    id: cleanId,
    email: cleanId.includes('@') ? cleanId : '',
    username: cleanId,
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
  }
}

function missingMethod(feature, methodName) {
  return async () => {
    throw new BackendNotAvailableError(feature, methodName)
  }
}

export function createFrappeAdapter({
  siteUrl,
  fetchImpl,
  getCookie,
} = {}) {
  let cachedCustomerResponse = null
  let customerSessionPromise = null

  function clearCustomerSessionCache() {
    cachedCustomerResponse = null
    customerSessionPromise = null
  }

  function setCachedCustomerSession(customer) {
    cachedCustomerResponse = customer ? { success: true, customer } : null
    customerSessionPromise = null
  }

  function clearCsrfToken() {
    // Frappe manages CSRF via its csrf_token cookie.
  }

  async function getCsrfToken() {
    return readCsrfCookie(typeof getCookie === 'function' ? getCookie() : undefined)
  }

  async function frappeFetch(path, { method = 'GET', body } = {}) {
    const resolvedBase = (siteUrl !== undefined ? siteUrl : defaultSiteUrl()).replace(/\/+$/, '')
    const url = `${resolvedBase}${path.startsWith('/') ? path : `/${path}`}`
    const headers = { Accept: 'application/json' }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }
    const csrf = await getCsrfToken()
    if (method !== 'GET' && csrf) {
      headers['X-Frappe-CSRF-Token'] = csrf
    }

    const caller = fetchImpl || globalThis.fetch
    const response = await caller(url, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    })

    let payload = {}
    let invalidJson = false
    try {
      payload = await response.json()
    } catch {
      payload = {}
      invalidJson = true
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        clearCustomerSessionCache()
      }
      const message =
        payload?.message ||
        payload?._server_messages ||
        (response.status === 401 ? 'Invalid credentials or session expired.' : `Frappe returned ${response.status}.`)
      throw buildHttpError(response.status, String(message), payload)
    }

    if (invalidJson) {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.')
    }

    return payload
  }

  async function loginCustomer(data = {}) {
    const identifier = String(data.identifier || data.usr || '').trim()
    const password = String(data.password ?? data.pwd ?? '')
    const payload = await frappeFetch('/api/method/login', {
      method: 'POST',
      body: { usr: identifier, pwd: password },
    })

    if (typeof payload?.message !== 'string' || !payload.message.trim()) {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    clearCustomerSessionCache()
    const customer = buildCustomerFromUser(identifier, payload?.full_name)
    return {
      success: true,
      message: payload.message,
      customer,
    }
  }

  async function logoutCustomer() {
    try {
      const payload = await frappeFetch('/api/method/logout', { method: 'POST', body: {} })
      return {
        success: true,
        message: payload?.message || 'Logged out.',
      }
    } finally {
      clearCustomerSessionCache()
    }
  }

  async function getCurrentCustomer({ forceRefresh = false } = {}) {
    if (forceRefresh) {
      cachedCustomerResponse = null
    }
    if (cachedCustomerResponse) {
      return cachedCustomerResponse
    }
    if (!customerSessionPromise) {
      customerSessionPromise = frappeFetch('/api/method/frappe.auth.get_logged_user')
        .then((payload) => {
          const rawUser = payload && typeof payload === 'object' ? payload.message : null
          const user = typeof rawUser === 'string' ? rawUser.trim() : ''
          if (!user || user === 'Guest') {
            cachedCustomerResponse = null
            return { success: false, customer: null }
          }
          const result = {
            success: true,
            customer: buildCustomerFromUser(user),
          }
          cachedCustomerResponse = result
          return result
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

  return {
    clearCsrfToken,
    getCsrfToken,
    setCachedCustomerSession,
    clearCustomerSessionCache,
    loginCustomer,
    logoutCustomer,
    getCurrentCustomer,
    getSecurityQuestions: missingMethod(
      'Security questions lookup',
      'dsa_loan customer security questions API (no security question storage in dsa_loan)'
    ),
    getCaptcha: missingMethod(
      'Customer registration CAPTCHA',
      'dsa_loan guest CAPTCHA endpoint (no guest CAPTCHA API in dsa_loan)'
    ),
    registerCustomer: missingMethod(
      'Customer self-registration',
      'dsa_loan customer sign-up and Loan Customer user-link method'
    ),
    verifyRegistrationOtp: missingMethod(
      'Registration email OTP verification',
      'dsa_loan registration OTP verification method (no OTP API in dsa_loan)'
    ),
    resendRegistrationOtp: missingMethod(
      'Registration email OTP resend',
      'dsa_loan registration OTP resend method (no OTP API in dsa_loan)'
    ),
    requestPasswordReset: missingMethod(
      'Password reset OTP request',
      'dsa_loan 6-digit password reset OTP method (Frappe uses email reset links, not OTP codes)'
    ),
    verifyPasswordResetOtp: missingMethod(
      'Password reset OTP verification',
      'dsa_loan password reset OTP verification method'
    ),
    resetPassword: missingMethod(
      'OTP-verified password reset',
      'dsa_loan session-grant password reset method'
    ),
    getEnquiries: missingMethod(
      'Customer enquiry list',
      'dsa_loan customer enquiry list method (read method for customer CRM Leads / Loan Applications)'
    ),
    getEnquiry: missingMethod(
      'Customer enquiry details',
      'dsa_loan customer enquiry detail method (with customer-safe statuses and documents)'
    ),
    createEnquiry: missingMethod(
      'Customer enquiry creation',
      'dsa_loan guest/customer CRM Lead creation method'
    ),
    saveEnquiry: missingMethod(
      'Customer enquiry draft save',
      'dsa_loan customer enquiry update method'
    ),
    submitEnquiry: missingMethod(
      'Customer enquiry submission',
      'dsa_loan customer enquiry submit method'
    ),
    sendEnquiryMobileOtp: missingMethod(
      'Mobile OTP send',
      'dsa_loan mobile OTP send method (no OTP/Fast2SMS concept in dsa_loan)'
    ),
    verifyEnquiryMobileOtp: missingMethod(
      'Mobile OTP verify',
      'dsa_loan mobile OTP verify method (no OTP/Fast2SMS concept in dsa_loan)'
    ),
    resendEnquiryMobileOtp: missingMethod(
      'Mobile OTP resend',
      'dsa_loan mobile OTP resend method (no OTP/Fast2SMS concept in dsa_loan)'
    ),
    addEnquiryDocuments: missingMethod(
      'Customer document upload',
      'dsa_loan Document Checklist Item upload method'
    ),
    addEnquiryReply: missingMethod(
      'Customer enquiry reply',
      'dsa_loan customer message method (Lender Query was removed in dsa_loan)'
    ),
  }
}

export const frappeAdapter = createFrappeAdapter()

export default frappeAdapter
