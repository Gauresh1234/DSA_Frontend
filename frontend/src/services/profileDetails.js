/* Rules for the details a customer can change on the profile page. */
import { parsePhoneNumberFromString } from 'libphonenumber-js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* A number without a country code is read as Indian. */
function parseMobile(value) {
  const parsed = parsePhoneNumberFromString(String(value ?? '').trim(), 'IN')
  return parsed?.isValid() ? parsed : null
}

/* "98765 43210" -> "+919876543210", as sign-up sends it; '' when not valid. */
export function normaliseMobile(value) {
  return parseMobile(value)?.number ?? ''
}

export function formatMobile(value) {
  return parseMobile(value)?.formatInternational() ?? String(value ?? '')
}

export function getProfileForm(customer) {
  return {
    firstName: customer?.firstName || '',
    lastName: customer?.lastName || '',
    mobile: formatMobile(customer?.mobile),
  }
}

export function validateProfile(form) {
  const errors = {}
  if (form.firstName.trim().length < 2) errors.firstName = 'First name must contain at least 2 characters.'
  if (form.lastName.trim().length < 2) errors.lastName = 'Last name must contain at least 2 characters.'
  if (!form.mobile.trim()) errors.mobile = 'Enter your mobile number.'
  else if (!normaliseMobile(form.mobile)) errors.mobile = 'Enter a valid mobile number, for example +91 98765 43210.'
  return errors
}

/* Spaces and the way the number is written do not count as a change. */
export function hasProfileChanges(form, customer) {
  const saved = getProfileForm(customer)
  return form.firstName.trim() !== saved.firstName.trim()
    || form.lastName.trim() !== saved.lastName.trim()
    || (normaliseMobile(form.mobile) || form.mobile.trim()) !== (normaliseMobile(saved.mobile) || saved.mobile.trim())
}

export function validateNewEmail(email, currentEmail) {
  const value = email.trim().toLowerCase()
  if (!value) return 'Enter your new email address.'
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address, for example name@example.com.'
  if (value === String(currentEmail || '').toLowerCase()) return 'This is already your email address.'
  return ''
}
