import { clearCustomerSessionCache, logoutCustomer } from './api.js'
import { clearDashboardSnapshot } from './dashboardSnapshot.js'

export const ENQUIRY_DRAFT_STORAGE_KEY = 'finconnect-enquiry-draft'
export const REGISTRATION_EMAIL_STORAGE_KEY = 'finconnect-registration-email'

function getStorage(kind) {
  try {
    return typeof globalThis !== 'undefined' ? globalThis[kind] : undefined
  } catch {
    return undefined
  }
}

export function clearCustomerStorage() {
  clearDashboardSnapshot()

  try {
    getStorage('localStorage')?.removeItem(ENQUIRY_DRAFT_STORAGE_KEY)
  } catch {
    // Ignore storage errors (e.g. private browsing).
  }

  try {
    getStorage('sessionStorage')?.removeItem(REGISTRATION_EMAIL_STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}

export async function logoutCustomerSession({
  router,
  beforeLogout,
  logoutFn = logoutCustomer,
} = {}) {
  if (typeof beforeLogout === 'function') {
    beforeLogout()
  }

  try {
    await logoutFn()
  } catch (error) {
    if (error?.response?.status !== 401) {
      const message = !error?.response
        ? 'Could not reach FinConnect to log you out. Please try again.'
        : error.response?.status === 429
          ? error.response.data?.message || 'Too many requests, please wait a few minutes.'
          : error.response.data?.message || 'Unable to log out. Please try again.'
      return { ok: false, message }
    }
  }

  clearCustomerStorage()
  clearCustomerSessionCache()
  if (router) {
    await router.replace({ name: 'Login' })
  }
  return { ok: true }
}
