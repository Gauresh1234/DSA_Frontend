import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  getPasswordChecks,
  hasRepeatingPattern,
  validatePasswordStrength,
} from '../src/services/passwordValidation.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test('validatePasswordStrength enforces length, 3-of-4 character classes, and no repeated characters or patterns', () => {
  assert.notEqual(validatePasswordStrength(''), '')
  assert.notEqual(validatePasswordStrength('Short1!a'), '')
  assert.notEqual(validatePasswordStrength('A'.repeat(129) + 'b1!'), '')

  // Rejected repeated character / pattern passwords
  for (const weak of [
    'aaaaaaaaaaaa',
    'AAAAAAAAAAAA',
    '111111111111',
    'abababababab',
    'Ab1!Ab1!Ab1!',
    'Ab1!Ab1!Ab1!A',
    'Abc123Abc123',
    'AaaaBbbb1111',
    'Passssss1234!',
  ]) {
    assert.equal(hasRepeatingPattern(weak), true, `Expected repeating pattern detection for ${weak}`)
    assert.notEqual(validatePasswordStrength(weak), '', `Expected rejection for ${weak}`)
    assert.equal(getPasswordChecks(weak).valid, false)
  }

  // Only 1 or 2 classes of 4
  assert.notEqual(validatePasswordStrength('abcdefghijklm'), '')
  assert.notEqual(validatePasswordStrength('Abcdefghijklm'), '')
  assert.notEqual(validatePasswordStrength('abcdef123456'), '')

  // Valid passwords: 3 of 4 classes (and 4 of 4), >= 12 chars, no repeating patterns
  for (const strong of [
    'FinConnect2026', // Upper + lower + number (3 classes)
    'finconnect!2026', // Lower + number + symbol (3 classes)
    'FINCONNECT!2026', // Upper + number + symbol (3 classes)
    'FinConnect!Home', // Upper + lower + symbol (3 classes)
    'Tr0ub4dor&3!Home', // All 4 classes
  ]) {
    assert.equal(validatePasswordStrength(strong), '', `Expected acceptance for ${strong}`)
    assert.equal(getPasswordChecks(strong).valid, true)
  }
})

test('shared password rule is wired into RegisterView, ForgotPasswordView, and PasswordStrength, and NOT LoginView', async () => {
  const [registerSrc, forgotSrc, strengthSrc, loginSrc] = await Promise.all([
    fs.readFile(path.resolve(__dirname, '../src/views/RegisterView.vue'), 'utf8'),
    fs.readFile(path.resolve(__dirname, '../src/views/ForgotPasswordView.vue'), 'utf8'),
    fs.readFile(path.resolve(__dirname, '../src/components/auth/PasswordStrength.vue'), 'utf8'),
    fs.readFile(path.resolve(__dirname, '../src/views/LoginView.vue'), 'utf8'),
  ])

  assert.match(registerSrc, /validatePasswordStrength\(form\.password\)/)
  assert.match(registerSrc, /getPasswordChecks\(form\.password\)\.valid/)
  assert.match(forgotSrc, /validatePasswordStrength\(newPassword\.value/)
  assert.match(strengthSrc, /getPasswordChecks\(props\.password\)/)
  assert.doesNotMatch(loginSrc, /passwordValidation|validatePasswordStrength/)
})
