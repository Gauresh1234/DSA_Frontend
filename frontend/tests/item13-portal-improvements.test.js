import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createServer } from 'vite'

import { formatAmountInWords } from '../src/services/amountInWords.js'
import { applyPrefill, describePrefill, loadEnquiryPrefill, pickPrefill } from '../src/services/enquiryPrefill.js'
import { hasChangedAnswers } from '../src/services/unsavedAnswers.js'
import {
  clearDashboardSnapshot,
  getDashboardScrollTarget,
  getSnapshotToken,
  readDashboardSnapshot,
  rememberDashboardGroup,
  rememberDashboardScroll,
  saveDashboardSnapshot,
} from '../src/services/dashboardSnapshot.js'
import { loginCustomer } from '../src/services/api.js'
import { createMockAdapter } from '../src/services/adapters/mockAdapter.js'
import { logoutCustomerSession } from '../src/services/session.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/* ---------- Amount in words ---------- */

test('formatAmountInWords spells out every part of an amount in lakh and crore', () => {
  assert.equal(formatAmountInWords(5000000), '₹50 lakh')
  assert.equal(formatAmountInWords('5250000'), '₹52 lakh 50 thousand')
  assert.equal(formatAmountInWords(12345678), '₹1 crore 23 lakh 45 thousand 678')
  assert.equal(formatAmountInWords(1000000000), '₹100 crore')
  assert.equal(formatAmountInWords(50000), '₹50 thousand')
  assert.equal(formatAmountInWords(500), '₹500')
})

test('formatAmountInWords says nothing for an empty or unusable amount', () => {
  for (const value of ['', 0, -5, 'abc', undefined]) {
    assert.equal(formatAmountInWords(value), '')
  }
})

/* ---------- Pre-fill ---------- */

const enquiry = (created, extra) => ({ created, city: 'Pune', state: 'Maharashtra', income_profile: 'Salaried', ...extra })

test('pickPrefill takes city, state and income profile from the newest enquiry', () => {
  const prefill = pickPrefill([
    enquiry('2026-12-01 10:00:00', { city: 'Nagpur' }),
    enquiry('2026-12-20 09:00:00', { city: 'Mumbai', income_profile: 'Business Owner' }),
    enquiry('2026-12-10 18:00:00', { city: 'Nashik' }),
  ])
  assert.equal(prefill.city, 'Mumbai')
  assert.equal(prefill.state, 'Maharashtra')
  assert.equal(prefill.income_profile, 'Business Owner')
})

test('pickPrefill leaves out missing values and values the form does not offer', () => {
  assert.deepEqual(pickPrefill([enquiry('2026-12-01', { state: 'Atlantis', income_profile: undefined })]), {
    city: 'Pune',
  })
  assert.deepEqual(pickPrefill([]), {})
})

test('loadEnquiryPrefill stays silent when the list cannot be loaded', async () => {
  assert.deepEqual(await loadEnquiryPrefill(async () => { throw new Error('down') }), {})
})

test('applyPrefill fills only what the customer has not typed', () => {
  const form = { city: 'Delhi', state: '', income_profile: '' }
  const filled = applyPrefill(form, { city: 'Pune', state: 'Delhi', income_profile: 'Salaried' })
  assert.deepEqual(form, { city: 'Delhi', state: 'Delhi', income_profile: 'Salaried' })
  assert.deepEqual(filled, ['state', 'income_profile'])
})

test('describePrefill names only the fields that were filled in', () => {
  assert.equal(describePrefill([]), '')
  assert.equal(describePrefill(['city']), 'City')
  assert.equal(describePrefill(['city', 'state']), 'City and state')
  assert.equal(describePrefill(['city', 'state', 'income_profile']), 'City, state and income profile')
  assert.equal(describePrefill(['state']), 'State')
})

test('a submitted enquiry pre-fills all three fields of the next one', async () => {
  const adapter = createMockAdapter({ initialSignedInEmail: 'demo@example.com' })
  await adapter.createEnquiry({
    loan_type: 'Plot',
    loan_purpose: 'Plot Purchase',
    amount: 1500000,
    tenure_months: 60,
    city: 'Nashik',
    state: 'Maharashtra',
    income_profile: 'Salaried',
    consent: { accepted: true, version: '2026-12' },
  })

  assert.deepEqual(await loadEnquiryPrefill(adapter.getEnquiries), {
    city: 'Nashik',
    state: 'Maharashtra',
    income_profile: 'Salaried',
  })
})

/* ---------- Leaving a half-filled form ---------- */

test('hasChangedAnswers compares what is on screen with what the form started with', () => {
  const start = { amount: '', city: 'Pune', consentAccepted: false }
  assert.equal(hasChangedAnswers({ ...start }, start), false)
  assert.equal(hasChangedAnswers({ ...start, amount: 500000 }, start), true)
  assert.equal(hasChangedAnswers({ ...start, city: '' }, start), true)
  assert.equal(hasChangedAnswers({ ...start, consentAccepted: true }, start), true)
  /* The number input turns "500000" into 500000; that is not a change. */
  assert.equal(hasChangedAnswers({ ...start, amount: 500000 }, { ...start, amount: '500000' }), false)
})

/* ---------- Dashboard memory ---------- */

const customer = { email: 'demo@example.com', firstName: 'Asha' }
const save = () => saveDashboardSnapshot({ customer, enquiries: [{ id: 'A' }], group: 'closed' }, getSnapshotToken())

test('the dashboard snapshot keeps the list and the chosen filter', () => {
  clearDashboardSnapshot()
  assert.equal(readDashboardSnapshot(), null)
  save()
  rememberDashboardGroup('disbursed')
  const snapshot = readDashboardSnapshot()
  assert.equal(snapshot.customer.email, 'demo@example.com')
  assert.deepEqual(snapshot.enquiries, [{ id: 'A' }])
  assert.equal(snapshot.group, 'disbursed')
})

test('a load that finishes after the snapshot was cleared is not remembered', () => {
  const token = getSnapshotToken()
  clearDashboardSnapshot()
  saveDashboardSnapshot({ customer, enquiries: [], group: 'closed' }, token)
  assert.equal(readDashboardSnapshot(), null)
})

test('logging out forgets the customer list', async () => {
  save()
  const result = await logoutCustomerSession({ logoutFn: async () => {} })
  assert.equal(result.ok, true)
  assert.equal(readDashboardSnapshot(), null)
})

test('logging in forgets the previous customer list', async () => {
  save()
  await loginCustomer({ identifier: 'other@example.com', password: 'x' }).catch(() => {})
  assert.equal(readDashboardSnapshot(), null)
})

test('the dashboard reopens where it was left after looking at an enquiry', () => {
  rememberDashboardScroll(640)
  const dashboard = { name: 'CustomerDashboard', hash: '' }
  const details = { name: 'EnquiryDetails' }

  assert.deepEqual(getDashboardScrollTarget(dashboard, details, null), { top: 640 })
  assert.deepEqual(getDashboardScrollTarget(dashboard, { name: 'NewEnquiry' }, null), { top: 0 })
  assert.deepEqual(getDashboardScrollTarget(details, dashboard, null), { top: 0 })
  assert.deepEqual(getDashboardScrollTarget(dashboard, details, { top: 12 }), { top: 12 })
  /* Dropping the section from the address afterwards must not jump back to the top. */
  assert.equal(getDashboardScrollTarget(dashboard, { name: 'CustomerDashboard' }, null), false)
  /* A section link scrolls itself once the page has its data. */
  assert.equal(getDashboardScrollTarget({ name: 'CustomerDashboard', hash: '#profile' }, details, null), false)
})

/* ---------- Progress tracker ---------- */

test('the progress tracker marks earlier steps done and the present one current', async () => {
  const vite = await createServer({
    root,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  })

  try {
    const { default: StageTracker } = await vite.ssrLoadModule('/src/components/dashboard/StageTracker.vue')
    const render = stage => renderToString(createSSRApp(StageTracker, { stage }))

    const html = await render('documents')
    assert.equal(html.match(/<li class="done"/g)?.length, 2)
    assert.equal(html.match(/<li class="current"/g)?.length, 1)
    assert.match(html, /Step 3 of 6/)
    assert.doesNotMatch(await render('closed'), /<li/)
  } finally {
    await vite.close()
  }
})
