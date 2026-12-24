import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

import {
  CONTACT_METHODS,
  CONTACT_TIMES,
  INCOME_PROFILES,
  INDIAN_STATES,
  LOAN_OPTIONS,
  LOAN_PURPOSES_BY_TYPE,
  LOAN_TYPES,
  findLoanOption,
  getPurposesForLoanType,
  isValidLoanPurpose,
} from '../src/config/loanCatalog.js'
import { createMockAdapter } from '../src/services/adapters/mockAdapter.js'
import { formatAmountInWords } from '../src/services/amountInWords.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')

test('loanCatalog exports the exact 5 loan types, purposes, 10 income profiles, contact preferences, and 36 Indian states from the backend', () => {
  assert.deepEqual(LOAN_TYPES, [
    'Home Loan',
    'Loan Against Property',
    'Balance Transfer',
    'Plot',
    'Plot + Construction',
  ])

  assert.deepEqual(LOAN_PURPOSES_BY_TYPE, {
    'Home Loan': [
      'Purchase - Ready Property',
      'Purchase - Under Construction',
      'Self Construction',
      'Extension / Renovation',
    ],
    'Loan Against Property': [
      'Business Expansion',
      'Working Capital',
      'Education',
      'Medical',
      'Marriage',
      'Debt Consolidation',
      'Other Personal Need',
    ],
    'Balance Transfer': [
      'Balance Transfer',
      'Balance Transfer + Top-up',
    ],
    Plot: ['Plot Purchase'],
    'Plot + Construction': ['Plot Purchase + Construction'],
  })

  assert.deepEqual(INCOME_PROFILES, [
    'Salaried',
    'Business Owner',
    'Self-employed Professional',
    'Freelancer / Gig Worker',
    'Agricultural Income',
    'Pension',
    'Rental Income',
    'NRI Income',
    'No Independent Income',
    'Other',
  ])

  assert.deepEqual(CONTACT_METHODS, ['Phone', 'Email', 'WhatsApp', 'Other'])
  assert.deepEqual(CONTACT_TIMES, [
    'Morning (9 am - 12 pm)',
    'Afternoon (12 - 4 pm)',
    'Evening (4 - 8 pm)',
    'Any time',
  ])

  assert.equal(INDIAN_STATES.length, 36)
  assert.deepEqual(INDIAN_STATES, [
    'Andaman and Nicobar Islands',
    'Andhra Pradesh',
    'Arunachal Pradesh',
    'Assam',
    'Bihar',
    'Chandigarh',
    'Chhattisgarh',
    'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi',
    'Goa',
    'Gujarat',
    'Haryana',
    'Himachal Pradesh',
    'Jammu and Kashmir',
    'Jharkhand',
    'Karnataka',
    'Kerala',
    'Ladakh',
    'Lakshadweep',
    'Madhya Pradesh',
    'Maharashtra',
    'Manipur',
    'Meghalaya',
    'Mizoram',
    'Nagaland',
    'Odisha',
    'Puducherry',
    'Punjab',
    'Rajasthan',
    'Sikkim',
    'Tamil Nadu',
    'Telangana',
    'Tripura',
    'Uttar Pradesh',
    'Uttarakhand',
    'West Bengal',
  ])

  assert.deepEqual(getPurposesForLoanType('Plot'), ['Plot Purchase'])
  assert.equal(isValidLoanPurpose('Home Loan', 'Extension / Renovation'), true)
  assert.equal(isValidLoanPurpose('Home Loan', 'Renovation'), false)
})

test('the loan options cover every backend type and purpose exactly once', () => {
  const offered = LOAN_OPTIONS.flatMap(option => option.purposes.map(purpose => `${option.loanType} > ${purpose}`))
  const accepted = LOAN_TYPES.flatMap(type => LOAN_PURPOSES_BY_TYPE[type].map(purpose => `${type} > ${purpose}`))
  assert.deepEqual([...offered].sort(), [...accepted].sort())

  const labels = LOAN_OPTIONS.map(option => option.label)
  assert.equal(new Set(labels).size, labels.length)
  assert.ok(labels.includes('Purchase - Ready Property'))
  assert.ok(labels.includes('Purchase - Under Construction'))
  assert.ok(!labels.includes('Home Loan'))

  for (const label of labels) assert.equal(findLoanOption(label).label, label)
  assert.equal(findLoanOption('Home Loan').label, 'Purchase - Ready Property')
  assert.equal(findLoanOption('Car Loan'), undefined)
})

test('mockAdapter seeded enquiries all pass catalog purpose, income profile, and state validation', async () => {
  const adapter = createMockAdapter()
  await adapter.loginCustomer({ identifier: 'demo@example.com', password: 'Demo-Pass-2026' })
  const { items } = await adapter.getEnquiries()
  assert.equal(items.length, 8)
  for (const item of items) {
    assert.equal(
      isValidLoanPurpose(item.loan_type, item.loan_purpose),
      true,
      `Invalid seeded purpose for ${item.id}: ${item.loan_type} -> ${item.loan_purpose}`
    )
  }
})

test('EnquiryWizardView is a 3-step in-memory wizard without drafts, autosave, preferred_branch, or frontend open-enquiry counting', async () => {
  const wizPath = path.join(srcDir, 'views/EnquiryWizardView.vue')
  const source = await fs.readFile(wizPath, 'utf8')

  assert.doesNotMatch(
    source,
    /localStorage|saveMinimalEnquiryDraft|readMinimalEnquiryDraft|preferred_branch|getEnquiries|MAX_OPEN_ENQUIRIES/
  )
  assert.match(source, /tenure_months:\s*Number\(form\.years\)\s*\*\s*12/)
  assert.match(source, /createEnquiry\(payload\)/)

  const { descriptor } = parse(source)
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: wizPath,
    id: 'wizard-v1-test',
  })
  assert.equal(compiled.errors.length, 0)

  const vueModule = await import('vue')
  const renderFn = new Function(
    'require',
    `${compiled.code
      .replace(/import \{([^}]+)\} from ["']vue["'];?/g, (_, names) => `const {${names.replace(/\s+as\s+/g, ': ')}} = require("vue");`)
      .replace(/export function render/, 'return function render')}`
  )((id) => {
    if (id === 'vue') return vueModule
    throw new Error(`Unexpected import ${id}`)
  })

  const Stub = defineComponent({ template: '<div><slot /><slot name="actions" /><slot name="nav" /></div>' })
  const WizardStepOne = defineComponent({
    components: { PortalLayout: Stub, RouterLink: Stub, Check: Stub, CircleAlert: Stub, CircleCheck: Stub, LoaderCircle: Stub, LogOut: Stub },
    data: () => ({
      STEPS: [
        { key: 'loan', title: 'Loan requirement' },
        { key: 'profile', title: 'Your profile & preferences' },
        { key: 'review', title: 'Review & submit' },
      ],
      step: 0,
      loadingProfile: false,
      submitting: false,
      loggingOut: false,
      customer: { email: 'demo@example.com', firstName: 'Asha', lastName: 'Demo', mobile: '9876543210' },
      fullName: 'Asha Demo',
      errorMessage: '',
      logoutError: '',
      submittedEnquiry: null,
      LOAN_OPTIONS,
      INDIAN_STATES,
      INCOME_PROFILES,
      CONTACT_METHODS,
      CONTACT_TIMES,
      PORTAL_CONSENT: { version: '2026-12', enquiryText: 'Consent' },
      loanOption: LOAN_OPTIONS[0],
      tenureMonths: 240,
      form: {
        loan_type: 'Home Loan',
        loan_purpose: 'Purchase - Ready Property',
        amount: '5000000',
        years: '20',
        city: 'Pune',
        state: 'Maharashtra',
        income_profile: 'Salaried',
        preferred_contact_method: '',
        preferred_contact_time: '',
        referral_code: '',
        consentAccepted: false,
      },
      fieldErrors: {},
    }),
    methods: {
      formatRupees: val => `₹${val}`,
      formatAmountInWords,
      answerLeave: () => {},
      jumpToStep: () => {},
      goNext: () => {},
      goBack: () => {},
      handleSubmit: () => {},
      handleLogout: () => {},
      clearFieldError: () => {},
      selectLoanOption: () => {},
      startAnotherEnquiry: () => {},
    },
    render: renderFn,
  })

  const html = await renderToString(createSSRApp(WizardStepOne))
  assert.match(html, /Step 1 of 3/)
  assert.match(html, /₹50 lakh/)
  assert.doesNotMatch(html, /of 10/)
  for (const { label } of LOAN_OPTIONS) assert.ok(html.includes(`>${label}</option>`), `Expected ${label}`)
  // One purpose means nothing to choose, so the purpose field is not shown.
  assert.doesNotMatch(html, /Loan purpose/)

  const dashSource = await fs.readFile(path.join(srcDir, 'views/CustomerDashboardView.vue'), 'utf8')
  assert.match(dashSource, /loan_type:\s*selectedProduct\.value/)
  assert.match(dashSource, /query\.amount\s*=\s*String\(Math\.round\(Number\(calc\.amount\)\)\)/)
  assert.match(dashSource, /query\.years\s*=\s*String\(Math\.round\(Number\(calc\.years\)\)\)/)
})
