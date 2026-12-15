import { BackendNotAvailableError } from './adapters/errors.js'
import expressAdapter, {
  TOO_MANY_REQUESTS_MESSAGE,
  api as expressAxiosInstance,
  clearCsrfToken as clearExpressCsrfToken,
  clearCustomerSessionCache as clearExpressSessionCache,
  getCsrfToken as getExpressCsrfToken,
  resolveApiBaseUrl,
  setCachedCustomerSession as setExpressCustomerSession,
} from './adapters/expressAdapter.js'
import { createFrappeAdapter, frappeAdapter } from './adapters/frappeAdapter.js'

export {
  BackendNotAvailableError,
  TOO_MANY_REQUESTS_MESSAGE,
  resolveApiBaseUrl,
}

export function resolveApiAdapterName(env = import.meta?.env) {
  const raw = typeof env?.VITE_API_ADAPTER === 'string'
    ? env.VITE_API_ADAPTER.trim().toLowerCase()
    : ''
  if (!raw || raw === 'express') return 'express'
  if (raw === 'frappe') return 'frappe'
  throw new Error(`Unsupported VITE_API_ADAPTER "${raw}". Expected "express" or "frappe".`)
}

export function getApiAdapter(name = resolveApiAdapterName(), options) {
  if (name === 'frappe') {
    return options ? createFrappeAdapter(options) : frappeAdapter
  }
  return expressAdapter
}

const activeAdapter = getApiAdapter()

export function clearCsrfToken() {
  clearExpressCsrfToken()
  if (activeAdapter !== expressAdapter) {
    activeAdapter.clearCsrfToken?.()
  }
}

export function setCachedCustomerSession(customer) {
  activeAdapter.setCachedCustomerSession?.(customer)
}

export function clearCustomerSessionCache() {
  clearExpressSessionCache()
  frappeAdapter.clearCustomerSessionCache?.()
  if (activeAdapter !== expressAdapter && activeAdapter !== frappeAdapter) {
    activeAdapter.clearCustomerSessionCache?.()
  }
}

export async function getCsrfToken(options) {
  return activeAdapter === expressAdapter
    ? getExpressCsrfToken(options)
    : activeAdapter.getCsrfToken(options)
}

export function getApiErrorMessage(error, fallback) {
  if (error?.code === 'MISSING_API_BASE_URL') return error.message
  if (error?.code === 'BACKEND_NOT_AVAILABLE' || error instanceof BackendNotAvailableError) {
    return error.message
  }
  if (!error?.response) return fallback
  if (error.response.status === 429) {
    return error.response.data?.message || TOO_MANY_REQUESTS_MESSAGE
  }
  return error.response.data?.message || fallback
}

export const getSecurityQuestions = (...args) => activeAdapter.getSecurityQuestions(...args)
export const verifyRegistrationOtp = (...args) => activeAdapter.verifyRegistrationOtp(...args)
export const resendRegistrationOtp = (...args) => activeAdapter.resendRegistrationOtp(...args)
export const loginCustomer = (...args) => activeAdapter.loginCustomer(...args)
export const requestPasswordReset = (...args) => activeAdapter.requestPasswordReset(...args)
export const verifyPasswordResetOtp = (...args) => activeAdapter.verifyPasswordResetOtp(...args)
export const resetPassword = (...args) => activeAdapter.resetPassword(...args)
export const getCurrentCustomer = (...args) => activeAdapter.getCurrentCustomer(...args)
export const logoutCustomer = (...args) => activeAdapter.logoutCustomer(...args)
export const getEnquiries = (...args) => activeAdapter.getEnquiries(...args)
export const getEnquiry = (...args) => activeAdapter.getEnquiry(...args)
export const createEnquiry = (...args) => activeAdapter.createEnquiry(...args)
export const saveEnquiry = (...args) => activeAdapter.saveEnquiry(...args)
export const submitEnquiry = (...args) => activeAdapter.submitEnquiry(...args)
export const sendEnquiryMobileOtp = (...args) => activeAdapter.sendEnquiryMobileOtp(...args)
export const verifyEnquiryMobileOtp = (...args) => activeAdapter.verifyEnquiryMobileOtp(...args)
export const resendEnquiryMobileOtp = (...args) => activeAdapter.resendEnquiryMobileOtp(...args)
export const addEnquiryDocuments = (...args) => activeAdapter.addEnquiryDocuments(...args)
export const addEnquiryReply = (...args) => activeAdapter.addEnquiryReply(...args)
export const getCaptcha = (...args) => activeAdapter.getCaptcha(...args)
export const registerCustomer = (...args) => activeAdapter.registerCustomer(...args)

export default expressAxiosInstance
