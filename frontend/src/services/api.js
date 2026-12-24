import { BackendNotAvailableError } from './adapters/errors.js'
import { createFrappeAdapter, frappeAdapter } from './adapters/frappeAdapter.js'
import { createMockAdapter, mockAdapter } from './adapters/mockAdapter.js'
import { createExpressAdapter, expressAdapter } from './adapters/expressAdapter.js'
import { clearDashboardSnapshot } from './dashboardSnapshot.js'

export { BackendNotAvailableError }

export const TOO_MANY_REQUESTS_MESSAGE =
  'Too many requests, please wait a few minutes.'

export function resolveApiAdapterName(env = import.meta.env) {
  const raw = typeof env?.VITE_API_ADAPTER === 'string'
    ? env.VITE_API_ADAPTER.trim().toLowerCase()
    : ''

  if (!raw || raw === 'frappe') return 'frappe'
  if (raw === 'mock') return 'mock'
  if (raw === 'express') return 'express'

  throw new Error(
    `Unsupported VITE_API_ADAPTER "${raw}". Expected "frappe", "mock" or "express".`
  )
}

export function getApiAdapter(name = resolveApiAdapterName(), options) {
  if (name === 'frappe') {
    return options ? createFrappeAdapter(options) : frappeAdapter
  }

  if (name === 'mock') {
    return options ? createMockAdapter(options) : mockAdapter
  }

  if (name === 'express') {
  const authAdapter = options
    ? createExpressAdapter(options)
    : expressAdapter

  return {
    ...authAdapter,

    setCachedCustomerSession(customer) {
      authAdapter.setCachedCustomerSession?.(customer)
      mockAdapter.setCachedCustomerSession?.(customer)
    },

    async loginCustomer(...args) {
      const result = await authAdapter.loginCustomer(...args)

      if (result?.success && result.customer) {
        mockAdapter.setCachedCustomerSession?.(result.customer)
      }

      return result
    },

    async getCurrentCustomer(...args) {
      const result = await authAdapter.getCurrentCustomer(...args)

      if (result?.success && result.customer) {
        mockAdapter.setCachedCustomerSession?.(result.customer)
      } else {
        mockAdapter.clearCustomerSessionCache?.()
      }

      return result
    },

    clearCustomerSessionCache() {
      authAdapter.clearCustomerSessionCache?.()
      mockAdapter.clearCustomerSessionCache?.()
    },

    async logoutCustomer(...args) {
      try {
        return await authAdapter.logoutCustomer(...args)
      } finally {
        mockAdapter.clearCustomerSessionCache?.()
      }
    },

    createEnquiry: (...args) => mockAdapter.createEnquiry(...args),
    getEnquiries: (...args) => mockAdapter.getEnquiries(...args),
    getEnquiry: (...args) => mockAdapter.getEnquiry(...args),
  }
}


  throw new Error(`Unsupported adapter "${name}".`)
}

const activeAdapter = getApiAdapter()

export function clearCsrfToken() {
  frappeAdapter.clearCsrfToken?.()
  mockAdapter.clearCsrfToken?.()
  expressAdapter.clearCsrfToken?.()
  activeAdapter.clearCsrfToken?.()
}

export function setCachedCustomerSession(customer) {
  activeAdapter.setCachedCustomerSession?.(customer)
}

export function clearCustomerSessionCache() {
  frappeAdapter.clearCustomerSessionCache?.()
  mockAdapter.clearCustomerSessionCache?.()
  expressAdapter.clearCustomerSessionCache?.()
  activeAdapter.clearCustomerSessionCache?.()
}

export function getApiErrorMessage(error, fallback) {
  if (
    error?.code === 'BACKEND_NOT_AVAILABLE' ||
    error instanceof BackendNotAvailableError
  ) {
    return error.message
  }

  if (!error?.response) return fallback

  if (error.response.status === 429) {
    return error.response.data?.message || TOO_MANY_REQUESTS_MESSAGE
  }

  return error.response.data?.message || fallback
}

export const getSecurityQuestions = (...args) =>
  activeAdapter.getSecurityQuestions(...args)

export const getCaptcha = (...args) =>
  activeAdapter.getCaptcha(...args)

export const registerCustomer = (...args) =>
  activeAdapter.registerCustomer(...args)

export const verifyRegistrationOtp = (...args) =>
  activeAdapter.verifyRegistrationOtp(...args)

export const resendRegistrationOtp = (...args) =>
  activeAdapter.resendRegistrationOtp(...args)

export const verifyPasswordResetOtp = (...args) =>
  activeAdapter.verifyPasswordResetOtp(...args)

export const resetPassword = (...args) =>
  activeAdapter.resetPassword(...args)

export const getCurrentCustomer = (...args) =>
  activeAdapter.getCurrentCustomer(...args)

export const loginCustomer = (...args) => {
  clearDashboardSnapshot()
  return activeAdapter.loginCustomer(...args)
}

export const logoutCustomer = (...args) =>
  activeAdapter.logoutCustomer(...args)

export const requestPasswordReset = (...args) =>
  activeAdapter.requestPasswordReset(...args)

export const createEnquiry = (...args) =>
  activeAdapter.createEnquiry(...args)

export const getEnquiries = (...args) =>
  activeAdapter.getEnquiries(...args)

export const getEnquiry = (...args) =>
  activeAdapter.getEnquiry(...args)
