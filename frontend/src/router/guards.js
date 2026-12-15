import { clearCustomerSessionCache, getCurrentCustomer } from '../services/api.js'

export function sanitizeRedirectPath(rawPath, fallback = '/dashboard') {
  if (typeof rawPath !== 'string') return fallback
  const trimmed = rawPath.trim()
  if (!trimmed || !trimmed.startsWith('/')) return fallback
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback
  if (/[\r\n\t\\]/.test(trimmed)) return fallback

  try {
    const parsed = new URL(trimmed, 'http://finconnect.internal')
    if (parsed.origin !== 'http://finconnect.internal') return fallback
    if (!parsed.pathname.startsWith('/')) return fallback
    if (parsed.pathname === '/login') return fallback
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

export function createCustomerAuthGuard({
  fetchCurrentCustomer = getCurrentCustomer,
  clearSessionCache = clearCustomerSessionCache,
} = {}) {
  let skipNextGuestCheck = false

  async function hasCustomerSession() {
    try {
      const response = await fetchCurrentCustomer()
      return Boolean(response?.success && response?.customer)
    } catch {
      clearSessionCache()
      return false
    }
  }

  return async function customerAuthGuard(to) {
    if (to.meta?.requiresCustomerAuth) {
      const authenticated = await hasCustomerSession()
      if (!authenticated) {
        skipNextGuestCheck = true
        return {
          name: 'Login',
          query: { redirect: sanitizeRedirectPath(to.fullPath, '/dashboard') },
        }
      }
      return true
    }

    if (to.meta?.guestOnly) {
      if (skipNextGuestCheck) {
        skipNextGuestCheck = false
        return true
      }
      const authenticated = await hasCustomerSession()
      if (authenticated) {
        return sanitizeRedirectPath(to.query?.redirect, '/dashboard')
      }
    }

    return true
  }
}
