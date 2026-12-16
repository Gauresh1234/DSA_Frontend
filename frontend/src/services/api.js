import { BackendNotAvailableError } from './adapters/errors.js'
import { createFrappeAdapter, frappeAdapter } from './adapters/frappeAdapter.js'
import { createMockAdapter, mockAdapter } from './adapters/mockAdapter.js'

export { BackendNotAvailableError }

export const TOO_MANY_REQUESTS_MESSAGE = 'Too many requests, please wait a few minutes.'

export function resolveApiAdapterName(env = import.meta.env) {
  const raw = typeof env?.VITE_API_ADAPTER === 'string'
    ? env.VITE_API_ADAPTER.trim().toLowerCase()
    : ''
  if (!raw || raw === 'frappe') return 'frappe'
  if (raw === 'mock') return 'mock'
  throw new Error(`Unsupported VITE_API_ADAPTER "${raw}". Expected "frappe" or "mock".`)
}

export function getApiAdapter(name = resolveApiAdapterName(), options) {
  if (name === 'frappe') {
    return options ? createFrappeAdapter(options) : frappeAdapter
  }
  if (name === 'mock') {
    return options ? createMockAdapter(options) : mockAdapter
  }
  throw new Error(`Unsupported adapter "${name}". Expected "frappe" or "mock".`)
}

const activeAdapter = getApiAdapter()

export function clearCsrfToken() {
  frappeAdapter.clearCsrfToken?.()
  mockAdapter.clearCsrfToken?.()
  activeAdapter.clearCsrfToken?.()
}

export function setCachedCustomerSession(customer) {
  activeAdapter.setCachedCustomerSession?.(customer)
}

export function clearCustomerSessionCache() {
  frappeAdapter.clearCustomerSessionCache?.()
  mockAdapter.clearCustomerSessionCache?.()
  activeAdapter.clearCustomerSessionCache?.()
}

export function getApiErrorMessage(error, fallback) {
  if (error?.code === 'BACKEND_NOT_AVAILABLE' || error instanceof BackendNotAvailableError) {
    return error.message
  }
  if (!error?.response) return fallback
  if (error.response.status === 429) {
    return error.response.data?.message || TOO_MANY_REQUESTS_MESSAGE
  }
  return error.response.data?.message || fallback
}

// Customer portal v1 API methods
export const signUp = (...args) => activeAdapter.signUp(...args)
export const getCurrentCustomer = (...args) => activeAdapter.getCurrentCustomer(...args)
export const loginCustomer = (...args) => activeAdapter.loginCustomer(...args)
export const logoutCustomer = (...args) => activeAdapter.logoutCustomer(...args)
export const requestPasswordReset = (...args) => activeAdapter.requestPasswordReset(...args)
export const createEnquiry = (...args) => activeAdapter.createEnquiry(...args)
export const getEnquiries = (...args) => activeAdapter.getEnquiries(...args)
export const getEnquiry = (...args) => activeAdapter.getEnquiry(...args)

// Temporary Part 1 build-bridge stubs for unrefactored legacy views (removed in Part 2).
function removedInVersion1(feature) {
  return async () => {
    throw new BackendNotAvailableError(feature, 'Removed in customer portal version 1')
  }
}

export const getSecurityQuestions = removedInVersion1('Security questions')
export const getCaptcha = removedInVersion1('Registration CAPTCHA')
export const registerCustomer = removedInVersion1('Legacy registration')
export const verifyRegistrationOtp = removedInVersion1('Registration email OTP')
export const resendRegistrationOtp = removedInVersion1('Registration OTP resend')
export const verifyPasswordResetOtp = removedInVersion1('Password reset OTP')
export const resetPassword = removedInVersion1('OTP password reset')
export const saveEnquiry = removedInVersion1('Draft enquiry save')
export const submitEnquiry = removedInVersion1('Draft enquiry submit')
export const sendEnquiryMobileOtp = removedInVersion1('Mobile OTP')
export const verifyEnquiryMobileOtp = removedInVersion1('Mobile OTP verification')
export const resendEnquiryMobileOtp = removedInVersion1('Mobile OTP resend')
export const addEnquiryDocuments = removedInVersion1('Enquiry document upload')
export const addEnquiryReply = removedInVersion1('Enquiry reply')
