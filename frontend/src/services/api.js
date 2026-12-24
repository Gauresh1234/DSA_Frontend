import { BackendNotAvailableError } from './adapters/errors.js'
import { createFrappeAdapter, frappeAdapter } from './adapters/frappeAdapter.js'
import { createMockAdapter, mockAdapter } from './adapters/mockAdapter.js'
import { clearDashboardSnapshot } from './dashboardSnapshot.js'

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
export const getSecurityQuestions = (...args) => activeAdapter.getSecurityQuestions(...args)
export const getCaptcha = (...args) => activeAdapter.getCaptcha(...args)
export const registerCustomer = (...args) => activeAdapter.registerCustomer(...args)
export const verifyRegistrationOtp = (...args) => activeAdapter.verifyRegistrationOtp(...args)
export const resendRegistrationOtp = (...args) => activeAdapter.resendRegistrationOtp(...args)
export const verifyPasswordResetOtp = (...args) => activeAdapter.verifyPasswordResetOtp(...args)
export const resetPassword = (...args) => activeAdapter.resetPassword(...args)
export const getCurrentCustomer = (...args) => activeAdapter.getCurrentCustomer(...args)
export const loginCustomer = (...args) => {
  clearDashboardSnapshot()
  return activeAdapter.loginCustomer(...args)
}
export const logoutCustomer = (...args) => activeAdapter.logoutCustomer(...args)
export const requestPasswordReset = (...args) => activeAdapter.requestPasswordReset(...args)
export const updateProfile = (...args) => activeAdapter.updateProfile(...args)
export const requestEmailChange = (...args) => activeAdapter.requestEmailChange(...args)
export const verifyEmailChange = (...args) => activeAdapter.verifyEmailChange(...args)
export const createEnquiry = (...args) => activeAdapter.createEnquiry(...args)
export const getEnquiries = (...args) => activeAdapter.getEnquiries(...args)
export const getEnquiry = (...args) => activeAdapter.getEnquiry(...args)
