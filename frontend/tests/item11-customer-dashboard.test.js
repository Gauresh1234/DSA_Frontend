import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as Vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

import {
  ENQUIRY_GROUPS,
  formatLoanAmount,
  formatTenure,
  getDefaultGroup,
  getGreeting,
  getHeroSummary,
  getNextStepText,
  getStepState,
  groupEnquiries,
} from '../src/services/dashboardSummary.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')

const stageItem = (stage, extra = {}) => ({ id: stage, stage, action_needed: false, ...extra })

test('groupEnquiries splits enquiries into in progress, disbursed and closed', () => {
  const groups = groupEnquiries([
    'received', 'in_review', 'documents', 'with_lender', 'sanctioned', 'disbursed', 'closed', 'not_proceeding', 'brand_new_stage',
  ].map(stage => stageItem(stage)))

  assert.deepEqual(ENQUIRY_GROUPS.map(group => group.key), ['in_progress', 'disbursed', 'closed'])
  assert.deepEqual(
    groups.in_progress.map(item => item.stage),
    ['received', 'in_review', 'documents', 'with_lender', 'sanctioned', 'brand_new_stage']
  )
  assert.deepEqual(groups.disbursed.map(item => item.stage), ['disbursed'])
  assert.deepEqual(groups.closed.map(item => item.stage), ['closed', 'not_proceeding'])
})

test('getDefaultGroup opens the first group that has something in it', () => {
  assert.equal(getDefaultGroup(groupEnquiries([stageItem('received'), stageItem('closed')])), 'in_progress')
  assert.equal(getDefaultGroup(groupEnquiries([stageItem('closed')])), 'closed')
  assert.equal(getDefaultGroup(groupEnquiries([stageItem('disbursed'), stageItem('closed')])), 'disbursed')
  assert.equal(getDefaultGroup(groupEnquiries([])), 'in_progress')
})

test('formatLoanAmount uses lakh and crore only when no precision is lost', () => {
  assert.equal(formatLoanAmount(5000000), '₹50 lakh')
  assert.equal(formatLoanAmount(3550000), '₹35.5 lakh')
  assert.equal(formatLoanAmount(10000000), '₹1 crore')
  assert.equal(formatLoanAmount(12000000), '₹1.2 crore')
  assert.equal(formatLoanAmount(12345000), '₹123.45 lakh')
  assert.equal(formatLoanAmount(5012345), '₹50,12,345')
  assert.equal(formatLoanAmount(90000), '₹90,000')
  assert.equal(formatLoanAmount(undefined), '₹0')
})

test('formatTenure reads whole years, otherwise months', () => {
  assert.equal(formatTenure(240), '20 years')
  assert.equal(formatTenure(12), '1 year')
  assert.equal(formatTenure(18), '18 months')
  assert.equal(formatTenure(undefined), '')
})

test('getStepState marks earlier steps done and the present step current', () => {
  assert.equal(getStepState('documents', 1), 'done')
  assert.equal(getStepState('documents', 2), 'current')
  assert.equal(getStepState('documents', 3), '')
  assert.equal(getStepState('disbursed', 5), 'done')
  assert.equal(getStepState('closed', 0), '')
})

test('getNextStepText explains each stage and never promises a timeline', () => {
  const stages = ['received', 'in_review', 'documents', 'with_lender', 'sanctioned', 'disbursed', 'closed', 'not_proceeding', 'brand_new_stage']
  for (const stage of stages) {
    const text = getNextStepText(stageItem(stage))
    assert.ok(text.length > 0, `${stage} needs a next-step line`)
    assert.doesNotMatch(text, /\b(today|tomorrow|hours?|days?|weeks?|soon|shortly)\b/i)
  }
  assert.equal(getNextStepText(stageItem('received')), 'Our team will review your enquiry next.')
  assert.equal(
    getNextStepText(stageItem('documents', { action_needed: true })),
    'Our team will contact you directly.'
  )
})

test('getHeroSummary counts what is in progress and what waits on the customer', () => {
  assert.equal(
    getHeroSummary([stageItem('received'), stageItem('documents', { action_needed: true }), stageItem('closed')]),
    '2 enquiries in progress · 1 waiting on you'
  )
  assert.equal(getHeroSummary([stageItem('received')]), '1 enquiry in progress')
  assert.equal(getHeroSummary([stageItem('closed')]), 'No enquiries in progress right now')
  assert.equal(getHeroSummary([]), 'Tell us what you need and we will take it from there.')
})

test('getGreeting follows the time of day', () => {
  assert.equal(getGreeting(new Date(2026, 11, 22, 8)), 'Good morning')
  assert.equal(getGreeting(new Date(2026, 11, 22, 12)), 'Good afternoon')
  assert.equal(getGreeting(new Date(2026, 11, 22, 17)), 'Good evening')
})

/* ---------- Dashboard template ---------- */

async function compileRender(file) {
  const filename = path.join(srcDir, file)
  const { descriptor } = parse(await fs.readFile(filename, 'utf8'))
  const compiled = compileTemplate({ source: descriptor.template.content, filename, id: 'dashboard-test' })
  assert.equal(compiled.errors.length, 0)

  return new Function(
    'require',
    compiled.code
      .replace(/import \{([^}]+)\} from ["']vue["'];?/g, (_, names) => `const {${names.replace(/\s+as\s+/g, ': ')}} = require("vue");`)
      .replace(/export function render/, 'return function render')
  )(() => Vue)
}

const stub = { template: '<span><slot /></span>' }

async function renderStrict(app, iconNames) {
  for (const name of iconNames) app.component(name, stub)

  const warnings = []
  app.config.warnHandler = message => warnings.push(message)
  const html = await renderToString(app)
  assert.deepEqual(warnings, [])
  return html
}

async function renderShell() {
  const app = Vue.createSSRApp({
    data: () => ({
      NAV: [{ id: 'home', label: 'Home' }],
      TABS: [{ id: 'home', label: 'Home', icon: 'span' }],
      customer: { firstName: 'Asha', lastName: 'Demo' },
      fullName: 'Asha Demo',
      initials: 'AD',
      active: 'home',
      loggingOut: false,
      currentYear: 2026,
    }),
    methods: { emit() {} },
    render: await compileRender('components/dashboard/CustomerShell.vue'),
  })
  return renderStrict(app, ['RouterLink', 'FinConnectLogo', 'LoaderCircle', 'LogOut'])
}

async function renderDashboard(state = {}) {
  const render = await compileRender('views/CustomerDashboardView.vue')

  const enquiries = state.enquiries ?? []
  const groups = groupEnquiries(enquiries)

  const app = Vue.createSSRApp({
    data: () => ({
      ENQUIRY_GROUPS,
      LIMITS: { amount: {}, rate: {}, years: {} },
      calculatorLoanTypes: ['Home Loan'],
      activeSection: 'home',
      selectedProduct: 'Home Loan',
      calc: { amount: 2500000, rate: 8.75, years: 20 },
      emi: { months: 240, interest: 0, total: 0 },
      shownEmi: 0,
      customer: { firstName: 'Asha', lastName: 'Demo', email: 'demo@example.com', mobile: '9876543210' },
      fullName: 'Asha Demo',
      greeting: 'Good morning',
      enquiries,
      heroSummary: getHeroSummary(enquiries),
      loading: false,
      loadError: '',
      enquiriesLoading: false,
      enquiryError: '',
      loggingOut: false,
      logoutError: '',
      resetSending: false,
      resetRequestError: '',
      attentionEnquiries: enquiries.filter(item => item.action_needed),
      groups,
      activeGroup: getDefaultGroup(groups),
      visibleEnquiries: groups[getDefaultGroup(groups)],
      currentYear: 2026,
      ...state,
    }),
    methods: {
      formatRupees: value => `₹${value}`,
      formatLoanAmount,
      getStageLabel: item => item.stage_label ?? item.stage,
      goToSection() {},
      startEnquiry() {},
      startEnquiryWithEstimate() {},
      viewEnquiry() {},
      handleLogout() {},
      handleChangePassword() {},
      loadCustomer() {},
    },
    render,
  })

  app.component('CustomerShell', stub)
  app.component('EnquiryCard', {
    props: ['enquiry'],
    render() {
      return Vue.h('article', `card:${this.enquiry.id}`)
    },
  })

  return renderStrict(app, ['RouterLink', 'CircleAlert', 'LoaderCircle', 'RotateCw', 'TriangleAlert'])
}

test('a new customer sees how to start, and no empty tabs', async () => {
  const html = await renderDashboard({ enquiries: [] })
  assert.match(html, /Start your first loan enquiry/)
  assert.doesNotMatch(html, /Filter enquiries/)
})

test('a failed or unfinished enquiry load never looks like a new customer', async () => {
  const failed = await renderDashboard({ enquiryError: 'Backend unavailable' })
  assert.match(failed, /Backend unavailable/)
  assert.doesNotMatch(failed, /Start your first loan enquiry|Tell us what you need/)

  const loading = await renderDashboard({ enquiriesLoading: true })
  assert.doesNotMatch(loading, /Start your first loan enquiry|Tell us what you need/)
})

test('every enquiry needing action gets its own attention card', async () => {
  const html = await renderDashboard({
    enquiries: [
      stageItem('in_review', { id: 'A', action_needed: true, stage_label: 'We need more information from you', loan_type: 'Plot', amount: 100 }),
      stageItem('documents', { id: 'B', action_needed: true, stage_label: 'Documents needed', loan_type: 'Home Loan', amount: 200 }),
      stageItem('received', { id: 'C' }),
    ],
  })
  assert.match(html, /Needs your attention/)
  assert.match(html, /We need more information from you/)
  assert.match(html, /Documents needed/)
  assert.doesNotMatch(html, /Upload/i)
  assert.match(html, /card:C/)
  assert.match(html, /Filter enquiries/)
})

test('log out stays reachable and the name, email and mobile are shown', async () => {
  assert.match(await renderShell(), /aria-label="Log out"/)

  const html = await renderDashboard()
  for (const value of ['Asha Demo', 'demo@example.com', '9876543210']) {
    assert.ok(html.includes(value), `missing ${value}`)
  }
})
