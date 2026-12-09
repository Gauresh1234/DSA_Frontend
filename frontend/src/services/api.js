import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Get CSRF token before modifying requests
async function getCsrfToken() {
  const response = await api.get('/csrf-token')
  return response.data.csrfToken
}

export async function getSecurityQuestions() {
  const response = await api.get('/security-questions')
  return response.data
}

export async function verifyRegistrationOtp(data) {
  const csrfToken = await getCsrfToken()

  const response = await api.post('/otp/verify', data, {
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  })

  return response.data
}

export async function loginCustomer(data) {
  const csrfToken = await getCsrfToken()

  const response = await api.post('/auth/login', data, {
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  })

  return response.data
}

// Password reset: request a code, verify it, then set the new password.
// verify-reset-otp regenerates the session, so each call fetches a
// fresh CSRF token rather than reusing an earlier one.
export async function requestPasswordReset(data) {
  const csrfToken = await getCsrfToken()

  const response = await api.post('/auth/forgot-password', data, {
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  })

  return response.data
}

export async function verifyPasswordResetOtp(data) {
  const csrfToken = await getCsrfToken()

  const response = await api.post('/auth/verify-reset-otp', data, {
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  })

  return response.data
}

export async function resetPassword(data) {
  const csrfToken = await getCsrfToken()

  const response = await api.post('/auth/reset-password', data, {
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  })

  return response.data
}

// Returns { success, customer } for the signed-in customer; 401 when the
// session is missing or no longer valid.
export async function getCurrentCustomer() {
  const response = await api.get('/auth/me')
  return response.data
}

export async function logoutCustomer() {
  const csrfToken = await getCsrfToken()

  const response = await api.post('/auth/logout', {}, {
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  })

  return response.data
}

export async function getCaptcha() {
  const response = await api.get('/captcha/generate')
  return response.data
}

export async function registerCustomer(data) {
  const csrfToken = await getCsrfToken()

  const response = await api.post('/register', data, {
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  })

  return response.data
}

export default api