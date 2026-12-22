import test from 'node:test'
import assert from 'node:assert/strict'

import {
  MOCK_CAPTCHA_ANSWER,
  MOCK_EMAIL_CODE,
  createMockAdapter,
} from '../src/services/adapters/mockAdapter.js'

const registration = {
  firstName: 'John',
  lastName: 'Doe',
  email: 'john.doe@example.com',
  username: 'johndoe',
  phoneNumber: '+919812345678',
  password: 'Harbour-Lantern-92',
  captchaAnswer: MOCK_CAPTCHA_ANSWER,
}

test('sign-up needs the CAPTCHA, then the emailed code, before the account can log in', async () => {
  const adapter = createMockAdapter()

  await assert.rejects(
    () => adapter.registerCustomer({ ...registration, captchaAnswer: 'nope' }),
    err => err.response.status === 400 && /captcha/i.test(err.response.data.message)
  )

  const { customerId } = await adapter.registerCustomer(registration)
  const login = () => adapter.loginCustomer({ identifier: 'johndoe', password: registration.password })
  await assert.rejects(login, err => err.response.status === 401)
  await assert.rejects(
    () => adapter.verifyRegistrationOtp({ customerId, otp: '000000' }),
    err => err.response.status === 400
  )

  await adapter.verifyRegistrationOtp({ customerId, otp: MOCK_EMAIL_CODE })
  assert.equal((await login()).success, true)

  await assert.rejects(
    () => adapter.registerCustomer(registration),
    err => err.response.status === 409 && /already registered/i.test(err.response.data.message)
  )
})

test('password reset needs the emailed code before a new password is accepted', async () => {
  const adapter = createMockAdapter()
  const email = 'demo@example.com'
  const newPassword = 'Harbour-Lantern-92'

  await adapter.requestPasswordReset({ email })
  await assert.rejects(() => adapter.resetPassword({ newPassword }), err => err.response.status === 401)
  await assert.rejects(
    () => adapter.verifyPasswordResetOtp({ email, otp: '000000' }),
    err => err.response.status === 400
  )

  await adapter.verifyPasswordResetOtp({ email, otp: MOCK_EMAIL_CODE })
  await adapter.resetPassword({ newPassword })
  assert.equal((await adapter.loginCustomer({ identifier: email, password: newPassword })).success, true)
})
