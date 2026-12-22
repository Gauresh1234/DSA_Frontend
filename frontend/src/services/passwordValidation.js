export const MIN_PASSWORD_LENGTH = 12
export const MAX_PASSWORD_LENGTH = 128
export const MIN_PASSWORD_CLASSES = 3

/**
 * Reject single repeated characters (e.g. "aaaaaaaaaaaa"), long consecutive
 * character runs ("aaaa1111BBBB"), and simple repeating patterns
 * (e.g. "abababababab", "Ab1!Ab1!Ab1!", "Abc123Abc123").
 */
export function hasRepeatingPattern(password) {
  if (typeof password !== 'string' || !password) return false
  if (new Set(password).size === 1) return true
  if (/(.)\1{3,}/.test(password)) return true
  if (/^(.+)\1+$/.test(password)) return true

  const maxPeriod = Math.min(6, Math.floor(password.length / 2))
  for (let period = 1; period <= maxPeriod; period += 1) {
    const unit = password.slice(0, period)
    const repeated = unit.repeat(Math.ceil(password.length / period)).slice(0, password.length)
    if (repeated === password) {
      return true
    }
  }

  return false
}

export function getPasswordChecks(password = '') {
  const value = typeof password === 'string' ? password : ''
  const length = value.length >= MIN_PASSWORD_LENGTH
  const maxLength = value.length <= MAX_PASSWORD_LENGTH
  const uppercase = /[A-Z]/.test(value)
  const lowercase = /[a-z]/.test(value)
  const number = /[0-9]/.test(value)
  const symbol = /[^A-Za-z0-9]/.test(value)
  const classCount = [uppercase, lowercase, number, symbol].filter(Boolean).length
  const classesMet = classCount >= MIN_PASSWORD_CLASSES
  const noRepeat = Boolean(value) && !hasRepeatingPattern(value)

  return {
    length,
    maxLength,
    uppercase,
    lowercase,
    number,
    symbol,
    classCount,
    classesMet,
    noRepeat,
    valid: length && maxLength && classesMet && noRepeat,
  }
}

export function validatePasswordStrength(password, { emptyMessage = 'Enter a password.' } = {}) {
  const value = typeof password === 'string' ? password : ''
  if (!value) {
    return emptyMessage
  }
  if (value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    return `Password must contain between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`
  }

  const checks = getPasswordChecks(value)
  if (!checks.noRepeat) {
    return 'Choose a password without repeated characters or simple repeating patterns.'
  }
  if (!checks.classesMet) {
    return 'Include at least three of: uppercase letters, lowercase letters, numbers, and symbols.'
  }
  return ''
}
