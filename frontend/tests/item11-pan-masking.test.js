import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { maskPan } from '../src/services/enquiryProgress.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test('maskPan leaves only the last 4 characters visible and handles empty or short values', () => {
  assert.equal(maskPan(''), '')
  assert.equal(maskPan(null), '')
  assert.equal(maskPan('   '), '')
  assert.equal(maskPan('1234'), '****')
  assert.equal(maskPan('ABCDE1234F'), '******234F')
  assert.equal(maskPan(' ABCDE1234F '), '******234F')
})

test('customer portal views use PAN details instead of KYC (DigiLocker) while preserving formData.documents key', async () => {
  const [wizardSrc, dashSrc, detailsSrc] = await Promise.all([
    fs.readFile(path.resolve(__dirname, '../src/views/EnquiryWizardView.vue'), 'utf8'),
    fs.readFile(path.resolve(__dirname, '../src/views/CustomerDashboardView.vue'), 'utf8'),
    fs.readFile(path.resolve(__dirname, '../src/views/EnquiryDetailsView.vue'), 'utf8'),
  ])

  for (const [label, source] of [
    ['EnquiryWizardView', wizardSrc],
    ['CustomerDashboardView', dashSrc],
    ['EnquiryDetailsView', detailsSrc],
  ]) {
    assert.equal(/digilocker/i.test(source), false, `${label} must not mention DigiLocker`)
    assert.equal(source.includes('KYC (DigiLocker)'), false, `${label} must not contain old KYC (DigiLocker) label`)
    assert.equal(source.includes('PAN details'), true, `${label} must display PAN details`)
  }

  // Storage key formData.documents stays unchanged
  assert.match(wizardSrc, /documents:\s*''/)
  assert.match(wizardSrc, /key:\s*'documents',\s*label:\s*'PAN number'/)
  assert.match(detailsSrc, /name:\s*'PAN details',\s*value:\s*maskPan\(formData\.value\.documents\)/)
})
