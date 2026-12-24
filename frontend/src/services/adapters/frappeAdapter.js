import { BackendNotAvailableError } from './errors.js'

export const PORTAL_METHOD_PREFIX = '/api/method/dsa_loan.dsa_loan_portal.customer_portal.'
const TOO_MANY_REQUESTS_MESSAGE = 'Too many requests, please wait a few minutes.'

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

function stripHtml(value) {
  return String(value ?? '')
    .replace(/<(?:br|\/p|\/div|\/li|p|div|li)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, '\'')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseServerMessages(raw) {
  if (!raw || typeof raw !== 'string') return ''
  try {
    const outer = JSON.parse(raw)
    if (!Array.isArray(outer)) {
      return stripHtml(typeof outer === 'object' && outer?.message ? outer.message : raw)
    }
    const parts = outer.map((entry) => {
      if (typeof entry === 'string') {
        try {
          const parsed = JSON.parse(entry)
          return stripHtml(parsed?.message ?? parsed ?? entry)
        } catch {
          return stripHtml(entry)
        }
      }
      if (entry && typeof entry === 'object') {
        return stripHtml(entry.message ?? entry.msg ?? '')
      }
      return ''
    }).filter(Boolean)
    return parts.join(' ').trim()
  } catch {
    return stripHtml(raw)
  }
}

function extractFrappeErrorMessage(status, payload) {
  const fromServerMessages = parseServerMessages(payload?._server_messages)
  if (fromServerMessages) return fromServerMessages
  if (typeof payload?.message === 'string' && payload.message.trim()) {
    const cleaned = stripHtml(payload.message)
    if (cleaned) return cleaned
  }
  if (status === 401) return 'Invalid login credentials'
  if (status === 429) return TOO_MANY_REQUESTS_MESSAGE
  return `Frappe returned ${status}.`
}

function buildHttpError(status, message, data = {}, extra = {}) {
  const err = new Error(message)
  err.response = {
    status,
    data: {
      success: false,
      message,
      ...(data && typeof data === 'object' ? data : {}),
      message,
    },
  }
  Object.assign(err, extra)
  return err
}

function mapUserToCustomer(msg) {
  const email = String(msg?.email || '').trim()
  return {
    id: email,
    email,
    firstName: String(msg?.first_name || ''),
    lastName: String(msg?.last_name || ''),
    mobile: String(msg?.mobile || ''),
  }
}

export function createFrappeAdapter({
  siteUrl,
  fetchImpl,
} = {}) {
  let csrfToken = ''
  let cachedCustomerResponse = null
  let customerSessionPromise = null

  function clearCsrfToken() {
    csrfToken = ''
  }

  function clearCustomerSessionCache() {
    cachedCustomerResponse = null
    customerSessionPromise = null
  }

  function setCachedCustomerSession(customer) {
    cachedCustomerResponse = customer ? { success: true, customer } : null
    customerSessionPromise = null
  }

  async function frappeFetch(
    path,
    {
      method = 'GET',
      body,
      skipCsrf = false,
      feature = path,
      _csrfRetried = false,
    } = {}
  ) {
    const resolvedBase = (siteUrl !== undefined ? siteUrl : defaultSiteUrl()).replace(/\/+$/, '')
    const url = `${resolvedBase}${path.startsWith('/') ? path : `/${path}`}`
    const headers = { Accept: 'application/json' }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }
    if (method === 'POST' && !skipCsrf && csrfToken) {
      headers['X-Frappe-CSRF-Token'] = csrfToken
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
      if (response.status === 403 && method === 'POST' && !skipCsrf && !_csrfRetried) {
        const refreshed = await getCurrentCustomer({ forceRefresh: true })
        if (refreshed.success && csrfToken) {
          return frappeFetch(path, {
            method,
            body,
            skipCsrf,
            feature,
            _csrfRetried: true,
          })
        }
      }

      if (response.status === 401 || response.status === 403) {
        clearCsrfToken()
        clearCustomerSessionCache()
      }

      const rawText = [
        typeof payload?.message === 'string' ? payload.message : '',
        payload?._server_messages,
        payload?.exception,
        payload?.exc,
      ].filter(Boolean).join(' ')

      if (response.status === 417 && /Failed to get method for command/i.test(rawText)) {
        const unavailableErr = new BackendNotAvailableError(feature, stripHtml(rawText))
        unavailableErr.response = {
          status: 417,
          data: { success: false, message: unavailableErr.message },
        }
        throw unavailableErr
      }

      const message = response.status === 429
        ? (parseServerMessages(payload?._server_messages) ||
            (typeof payload?.message === 'string' && stripHtml(payload.message)) ||
            TOO_MANY_REQUESTS_MESSAGE)
        : extractFrappeErrorMessage(response.status, payload)

      throw buildHttpError(response.status, message, payload)
    }

    if (invalidJson || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw buildHttpError(
        502,
        'Unexpected response from the server. Check the Frappe site URL.',
        {},
        { isInvalidJson: true }
      )
    }

    return payload
  }

  // Guest calls for the code-based sign-up and password reset. These are
  // planned customer_portal methods; a missing one raises
  // BackendNotAvailableError in frappeFetch.
  async function guestCall(name, feature, body) {
    const payload = await frappeFetch(`${PORTAL_METHOD_PREFIX}${name}`, {
      ...(body === undefined ? {} : { method: 'POST', body }),
      skipCsrf: true,
      feature,
    })

    const msg = payload?.message
    if (!msg || typeof msg !== 'object' || typeof msg.success !== 'boolean') {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    return msg
  }

  const getSecurityQuestions = () => guestCall('security_questions', 'Security questions')
  const getCaptcha = () => guestCall('captcha', 'Registration CAPTCHA')
  const registerCustomer = data => guestCall('register', 'Customer registration', data)
  const verifyRegistrationOtp = data => guestCall('verify_registration_otp', 'Registration email code', data)
  const resendRegistrationOtp = data => guestCall('resend_registration_otp', 'Registration code resend', data)
  const requestPasswordReset = data => guestCall('request_password_reset', 'Password reset', data)
  const verifyPasswordResetOtp = data => guestCall('verify_password_reset_otp', 'Password reset code', data)
  const resetPassword = data => guestCall('reset_password', 'Password reset', data)

  async function getCurrentCustomer({ forceRefresh = false } = {}) {
    if (forceRefresh) {
      cachedCustomerResponse = null
    }
    if (cachedCustomerResponse) {
      return cachedCustomerResponse
    }
    if (!customerSessionPromise) {
      customerSessionPromise = frappeFetch(`${PORTAL_METHOD_PREFIX}me`, {
        feature: 'Customer profile lookup',
      })
        .then((payload) => {
          const msg = payload?.message
          if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
            clearCsrfToken()
            cachedCustomerResponse = null
            return { success: false, customer: null }
          }
          const email = typeof msg.email === 'string' ? msg.email.trim() : ''
          if (!email || email === 'Guest') {
            clearCsrfToken()
            cachedCustomerResponse = null
            return { success: false, customer: null }
          }

          csrfToken = typeof msg.csrf_token === 'string' ? msg.csrf_token : ''
          const result = {
            success: true,
            customer: mapUserToCustomer(msg),
          }
          cachedCustomerResponse = result
          return result
        })
        .catch((error) => {
          clearCsrfToken()
          cachedCustomerResponse = null
          const status = error?.response?.status
          if (status === 401 || status === 403 || error?.isInvalidJson) {
            return { success: false, customer: null }
          }
          throw error
        })
        .finally(() => {
          customerSessionPromise = null
        })
    }
    return customerSessionPromise
  }

  async function loginCustomer(data = {}) {
    clearCsrfToken()
    clearCustomerSessionCache()

    const identifier = String(data.identifier || data.usr || '').trim()
    const password = String(data.password ?? data.pwd ?? '')
    const payload = await frappeFetch('/api/method/login', {
      method: 'POST',
      skipCsrf: true,
      feature: 'Customer login',
      body: { usr: identifier, pwd: password },
    })

    if (typeof payload?.message !== 'string' || !payload.message.trim()) {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    const me = await getCurrentCustomer({ forceRefresh: true })
    if (!me.success || !me.customer) {
      // Best-effort cleanup so a staff or non-portal login does not leave a
      // half-authenticated Frappe session active in browser cookies.
      try {
        await frappeFetch('/api/method/logout', {
          method: 'POST',
          skipCsrf: true,
          body: {},
          feature: 'Logout',
        })
      } catch {
        // Ignore cleanup failures; portal access is still refused below.
      }
      clearCsrfToken()
      clearCustomerSessionCache()
      return {
        success: false,
        message: 'This account does not have customer portal access.',
      }
    }

    return {
      success: true,
      message: payload.message,
      customer: me.customer,
    }
  }

  async function logoutCustomer() {
    try {
      const payload = await frappeFetch('/api/method/logout', {
        method: 'POST',
        body: {},
        feature: 'Logout',
      })
      return {
        success: true,
        message: (typeof payload?.message === 'string' && stripHtml(payload.message)) || 'Logged out.',
      }
    } finally {
      clearCsrfToken()
      clearCustomerSessionCache()
    }
  }

  /* Profile changes answer with the same shape as `me`, which replaces the cached customer. */
  async function saveCustomer(name, feature, body) {
    const payload = await frappeFetch(`${PORTAL_METHOD_PREFIX}${name}`, { method: 'POST', body, feature })

    const msg = payload?.message
    if (!msg || typeof msg !== 'object' || typeof msg.email !== 'string' || !msg.email.trim()) {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    if (typeof msg.csrf_token === 'string' && msg.csrf_token) csrfToken = msg.csrf_token
    const result = { success: true, customer: mapUserToCustomer(msg) }
    setCachedCustomerSession(result.customer)
    return result
  }

  const updateProfile = ({ firstName, lastName, mobile } = {}) => saveCustomer('update_profile', 'Changing your details', {
    first_name: firstName,
    last_name: lastName,
    mobile,
  })

  const verifyEmailChange = ({ email, otp } = {}) => saveCustomer('verify_email_change', 'Changing your email', { email, otp })

  async function requestEmailChange({ email } = {}) {
    const payload = await frappeFetch(`${PORTAL_METHOD_PREFIX}request_email_change`, {
      method: 'POST',
      body: { email },
      feature: 'Changing your email',
    })

    const msg = payload?.message
    if (!msg || typeof msg !== 'object' || typeof msg.success !== 'boolean') {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    return msg
  }

  async function createEnquiry(enquiryPayload) {
    const payload = await frappeFetch(`${PORTAL_METHOD_PREFIX}create_enquiry`, {
      method: 'POST',
      body: enquiryPayload,
      feature: 'Create enquiry',
    })

    const msg = payload?.message
    if (!msg || typeof msg !== 'object' || (!msg.id && !msg.reference)) {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    return msg
  }

  async function getEnquiries() {
    const payload = await frappeFetch(`${PORTAL_METHOD_PREFIX}my_enquiries`, {
      feature: 'My enquiries',
    })

    const msg = payload?.message
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.items)) {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    return { items: msg.items }
  }

  async function getEnquiry(id) {
    const payload = await frappeFetch(
      `${PORTAL_METHOD_PREFIX}get_enquiry?id=${encodeURIComponent(String(id ?? ''))}`,
      { feature: 'Enquiry details' }
    )

    const msg = payload?.message
    if (!msg || typeof msg !== 'object' || (!msg.id && !msg.reference)) {
      throw buildHttpError(502, 'Unexpected response from the server. Check the Frappe site URL.', payload)
    }

    return msg
  }

  return {
    getSecurityQuestions,
    getCaptcha,
    registerCustomer,
    verifyRegistrationOtp,
    resendRegistrationOtp,
    verifyPasswordResetOtp,
    resetPassword,
    getCurrentCustomer,
    loginCustomer,
    logoutCustomer,
    requestPasswordReset,
    updateProfile,
    requestEmailChange,
    verifyEmailChange,
    createEnquiry,
    getEnquiries,
    getEnquiry,
    clearCsrfToken,
    clearCustomerSessionCache,
    setCachedCustomerSession,
  }
}

export const frappeAdapter = createFrappeAdapter()

export default frappeAdapter
