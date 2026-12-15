import { clearCustomerSessionCache, logoutCustomer } from './api.js'

export const ENQUIRY_DRAFT_STORAGE_KEY = 'finconnect-enquiry-draft'
export const REGISTRATION_EMAIL_STORAGE_KEY = 'finconnect-registration-email'

const ALLOWED_DRAFT_KEYS = new Set(['id', 'currentStep'])

function getStorage(kind) {
  try {
    return typeof globalThis !== 'undefined' ? globalThis[kind] : undefined
  } catch {
    return undefined
  }
}

export function clearCustomerStorage() {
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

export function readMinimalEnquiryDraft() {
  const storage = getStorage('localStorage')
  if (!storage) return null

  let raw = null
  try {
    raw = storage.getItem(ENQUIRY_DRAFT_STORAGE_KEY)
  } catch {
    return null
  }

  if (!raw) return null

  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      storage.removeItem(ENQUIRY_DRAFT_STORAGE_KEY)
      return null
    }

    const keys = Object.keys(parsed)
    if (keys.some(key => !ALLOWED_DRAFT_KEYS.has(key))) {
      storage.removeItem(ENQUIRY_DRAFT_STORAGE_KEY)
      return null
    }

    const id = parsed.id ? String(parsed.id) : ''
    const step = Number(parsed.currentStep)
    return {
      id,
      currentStep: Number.isFinite(step) ? Math.max(0, Math.min(10, step)) : 0,
    }
  } catch {
    try {
      storage.removeItem(ENQUIRY_DRAFT_STORAGE_KEY)
    } catch {
      // Ignore storage errors.
    }
    return null
  }
}

export function saveMinimalEnquiryDraft({ id = '', currentStep = 0 } = {}) {
  const storage = getStorage('localStorage')
  if (!storage) return

  const payload = {
    id: id ? String(id) : '',
    currentStep: Number.isFinite(Number(currentStep))
      ? Math.max(0, Math.min(10, Number(currentStep)))
      : 0,
  }

  try {
    storage.setItem(ENQUIRY_DRAFT_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Storage can be unavailable; backend persistence remains the source of truth.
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
