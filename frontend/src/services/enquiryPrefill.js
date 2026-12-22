/*
 * Fills city, state and income profile from the customer's newest enquiry, so a
 * repeat enquiry needs less typing. It reads the list and counts nothing: the
 * open-enquiry limit stays with the server.
 */
import { isValidIncomeProfile, isValidIndianState } from '../config/loanCatalog.js'
import { getEnquiries } from './api.js'

export function pickPrefill(items = []) {
  const [newest] = [...items].sort((a, b) => String(b.created).localeCompare(String(a.created)))
  if (!newest) return {}

  const prefill = {}
  const city = String(newest.city || '').trim()
  if (city) prefill.city = city
  if (isValidIndianState(newest.state)) prefill.state = newest.state
  if (isValidIncomeProfile(newest.income_profile)) prefill.income_profile = newest.income_profile
  return prefill
}

/* Pre-filling is a convenience, so a failed lookup just leaves the fields empty. */
export async function loadEnquiryPrefill(fetchEnquiries = getEnquiries) {
  try {
    const response = await fetchEnquiries()
    return pickPrefill(response?.items)
  } catch {
    return {}
  }
}

/* Writes into empty fields only and returns the names of the ones it filled. */
export function applyPrefill(form, prefill) {
  const filled = []
  for (const [key, value] of Object.entries(prefill)) {
    if (!form[key]) {
      form[key] = value
      filled.push(key)
    }
  }
  return filled
}

const FIELD_NAMES = { city: 'city', state: 'state', income_profile: 'income profile' }

/* "City and state", for the note that says what was filled in. */
export function describePrefill(keys) {
  const names = keys.map(key => FIELD_NAMES[key]).filter(Boolean)
  if (!names.length) return ''
  const text = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  return text[0].toUpperCase() + text.slice(1)
}
