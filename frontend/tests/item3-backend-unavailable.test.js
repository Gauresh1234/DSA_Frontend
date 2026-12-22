import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { BackendNotAvailableError, getApiErrorMessage } from '../src/services/api.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const viewsDir = path.resolve(__dirname, '../src/views')

test('BackendNotAvailableError preserves its specific message through getApiErrorMessage and across active portal views', async () => {
  const createErr = new BackendNotAvailableError(
    'Create enquiry',
    'Failed to get method for command dsa_loan.dsa_loan_portal.customer_portal.create_enquiry'
  )
  const enquiriesErr = new BackendNotAvailableError(
    'My enquiries',
    'Failed to get method for command dsa_loan.dsa_loan_portal.customer_portal.my_enquiries'
  )

  assert.equal(getApiErrorMessage(createErr, 'Unable to save.'), createErr.message)
  assert.notEqual(getApiErrorMessage(createErr, 'Unable to save.'), 'Unable to save.')
  assert.equal(
    getApiErrorMessage(enquiriesErr, 'We could not load your enquiries. Retry when the backend is available.'),
    enquiriesErr.message
  )

  assert.equal(
    getApiErrorMessage(new Error('Network Error'), 'We could not reach FinConnect. Check your connection and try again.'),
    'We could not reach FinConnect. Check your connection and try again.'
  )

  const [registerSrc, verifyRegSrc, forgotSrc, wizardSrc, detailsSrc, dashboardSrc] = await Promise.all([
    fs.readFile(path.join(viewsDir, 'RegisterView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'VerifyRegistrationOtpView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'ForgotPasswordView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'EnquiryWizardView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'EnquiryDetailsView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'CustomerDashboardView.vue'), 'utf8'),
  ])

  for (const [name, src] of [
    ['RegisterView', registerSrc],
    ['VerifyRegistrationOtpView', verifyRegSrc],
    ['ForgotPasswordView', forgotSrc],
    ['EnquiryWizardView', wizardSrc],
    ['EnquiryDetailsView', detailsSrc],
    ['CustomerDashboardView', dashboardSrc],
  ]) {
    assert.match(src, /getApiErrorMessage\(/, `${name} must use getApiErrorMessage`)
  }

  assert.match(dashboardSrc, /loadError\.value\s*=\s*getApiErrorMessage\(/)
  assert.match(dashboardSrc, /enquiryError\.value\s*=\s*getApiErrorMessage\(\s*error/)
})
