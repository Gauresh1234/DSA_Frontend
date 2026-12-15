import test from 'node:test'
import assert from 'node:assert/strict'

const {
  isVerifiedForMobile,
  normalizeMobile,
  resolveStep0NextAction,
  resolveStep1State,
} = await import('../src/services/enquiryVerification.js')

test('verified user with unchanged mobile and consent skips to About you with Continue button', () => {
  assert.equal(normalizeMobile('+91 98765-43210').slice(-10), '9876543210')
  assert.equal(
    isVerifiedForMobile({ phoneVerified: true, mobile: '9876543210', verifiedMobile: '9876543210' }),
    true
  )

  const step0 = resolveStep0NextAction({
    phoneVerified: true,
    mobile: '9876543210',
    verifiedMobile: '9876543210',
    consent: true,
  })
  assert.equal(step0.buttonLabel, 'Continue')
  assert.equal(step0.action, 'continue')
  assert.equal(step0.nextStep, 2)
})

test('verified user without consent goes to step 1 without re-sending OTP', () => {
  const step0 = resolveStep0NextAction({
    phoneVerified: true,
    mobile: '9876543210',
    verifiedMobile: '9876543210',
    consent: false,
  })
  assert.equal(step0.buttonLabel, 'Continue')
  assert.equal(step0.action, 'continue')
  assert.equal(step0.nextStep, 1)
})

test('opening step 1 while verified shows Mobile number verified, Continue button, and no code field', () => {
  const step1 = resolveStep1State({
    phoneVerified: true,
    mobile: '9876543210',
    verifiedMobile: '9876543210',
    otpSent: false,
  })
  assert.equal(step1.mode, 'verified')
  assert.equal(step1.showCodeField, false)
  assert.equal(step1.showResendButton, false)
  assert.equal(step1.buttonLabel, 'Continue')
  assert.match(step1.notice, /Mobile number verified/i)
})

test('changing mobile number requires a new OTP and never claims a code was sent unless otpSent is true', () => {
  const step0 = resolveStep0NextAction({
    phoneVerified: true,
    mobile: '9123456789',
    verifiedMobile: '9876543210',
    consent: true,
  })
  assert.equal(step0.buttonLabel, 'Send OTP')
  assert.equal(step0.action, 'send_otp')

  const beforeSend = resolveStep1State({
    phoneVerified: false,
    mobile: '9123456789',
    verifiedMobile: '',
    otpSent: false,
  })
  assert.equal(beforeSend.mode, 'needs_otp')
  assert.equal(beforeSend.showCodeField, false)
  assert.doesNotMatch(beforeSend.notice, /code was sent/i)

  const afterSend = resolveStep1State({
    phoneVerified: false,
    mobile: '9123456789',
    verifiedMobile: '',
    otpSent: true,
  })
  assert.equal(afterSend.mode, 'otp_sent')
  assert.equal(afterSend.showCodeField, true)
  assert.equal(afterSend.showResendButton, true)
  assert.match(afterSend.notice, /code was sent to 9123456789/i)
})
