import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

import {
  ENQUIRY_TRACKER_STAGES,
  computeEnquiryKpis,
  getStageBadgeVariant,
  getStageLabel,
  getStageTrackerIndex,
  isOutcomeStage,
} from '../src/services/enquiryStages.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')

test('enquiryStages handles all 6 tracker stages, terminal outcomes, API stage_label precedence, and KPIs', () => {
  assert.deepEqual(
    ENQUIRY_TRACKER_STAGES.map(item => item.key),
    ['received', 'in_review', 'documents', 'with_lender', 'sanctioned', 'disbursed']
  )

  assert.equal(getStageTrackerIndex('received'), 0)
  assert.equal(getStageTrackerIndex('with_lender'), 3)
  assert.equal(getStageTrackerIndex('disbursed'), 5)
  assert.equal(getStageTrackerIndex('closed'), -1)
  assert.equal(getStageTrackerIndex('not_proceeding'), -1)

  assert.equal(isOutcomeStage('closed'), true)
  assert.equal(isOutcomeStage('not_proceeding'), true)
  assert.equal(isOutcomeStage('with_lender'), false)

  assert.equal(
    getStageLabel({ stage: 'in_review', stage_label: 'Custom API wording' }),
    'Custom API wording'
  )
  assert.equal(getStageLabel({ stage: 'not_proceeding' }), 'Not going ahead')

  assert.equal(getStageBadgeVariant({ stage: 'with_lender', action_needed: true }), 'wait')
  assert.equal(getStageBadgeVariant({ stage: 'disbursed', action_needed: false }), 'ok')
  assert.equal(getStageBadgeVariant({ stage: 'closed', action_needed: false }), 'later')
  assert.equal(getStageBadgeVariant({ stage: 'in_review', action_needed: false }), 'info')

  const kpis = computeEnquiryKpis([
    { amount: 5000000, stage: 'received', action_needed: false },
    { amount: 3500000, stage: 'documents', action_needed: true },
    { amount: 1500000, stage: 'disbursed', action_needed: false },
  ])
  assert.deepEqual(kpis, {
    total: 3,
    actionNeeded: 1,
    disbursed: 1,
    requestedAmount: 10000000,
  })
})

test('EnquiryDetailsView renders read-only summary, API stage_label, action_needed note, and no edit or reply controls', async () => {
  const detailsPath = path.join(srcDir, 'views/EnquiryDetailsView.vue')
  const source = await fs.readFile(detailsPath, 'utf8')

  assert.doesNotMatch(source, /Send reply|Upload document|uploadDocument|sendReply|maskPan|editSection/)

  const { descriptor } = parse(source)
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: detailsPath,
    id: 'details-v1-test',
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

  const Stub = defineComponent({ template: '<div><slot /><slot name="actions" /></div>' })
  const StageTracker = defineComponent({ props: ['stage'], template: '<ol>tracker:{{ stage }}</ol>' })
  const Comp = defineComponent({
    components: { CustomerShell: Stub, StageTracker, RouterLink: Stub, CircleAlert: Stub, Info: Stub, LoaderCircle: Stub, RotateCw: Stub },
    data: () => ({
      ENQUIRY_TRACKER_STAGES,
      customer: { firstName: 'Asha', lastName: 'Demo', email: 'demo@example.com', mobile: '9876543210' },
      fullName: 'Asha Demo',
      loading: false,
      loadError: '',
      loggingOut: false,
      logoutError: '',
      enquiry: {
        id: 'CRM-LEAD-2026-00012',
        reference: 'CRM-LEAD-2026-00012',
        loan_type: 'Loan Against Property',
        loan_purpose: 'Business Expansion',
        amount: 3500000,
        tenure_months: 120,
        city: 'Mumbai',
        stage: 'in_review',
        stage_label: 'We need more information from you',
        action_needed: true,
        created: '2026-12-08 14:15:00',
        updated: '2026-12-12 11:00:00',
      },
      referenceLabel: 'CRM-LEAD-2026-00012',
      stageLabel: 'We need more information from you',
      isOutcome: false,
      nextStepText: 'Our team will contact you directly.',
      visual: { icon: 'span', color: '#000', soft: '#fff' },
      stageChipClass: 'fc-chip--wait',
      summaryRows: [
        { label: 'Reference', value: 'CRM-LEAD-2026-00012' },
        { label: 'Current stage', value: 'We need more information from you' },
      ],
    }),
    methods: {
      formatLoanAmount: val => `₹${val}`,
      formatDate: val => val,
      goToSection: () => {},
      handleLogout: () => {},
      loadDetails: () => {},
    },
    render: renderFn,
  })

  const html = await renderToString(createSSRApp(Comp))
  assert.match(html, /CRM-LEAD-2026-00012/)
  assert.match(html, /We need more information from you/)
  assert.match(html, /Action needed on your enquiry/)
  assert.match(html, /tracker:in_review/)
  assert.match(html, /Our team will contact you directly\./)
  assert.doesNotMatch(html, /Send reply|Upload document|>Edit</i)
})

test('the dashboard and profile page read me profile fields cleanly, with read-only enquiry cards without Edit or Continue', async () => {
  const dashSource = await fs.readFile(path.join(srcDir, 'views/CustomerDashboardView.vue'), 'utf8')
  const profileSource = await fs.readFile(path.join(srcDir, 'views/ProfileView.vue'), 'utf8')
  assert.match(profileSource, /requestPasswordReset/)
  assert.doesNotMatch(profileSource, /customer\.username|customer\.phoneNumber/)
  assert.doesNotMatch(dashSource, /Continue where you left off|View and update|customer\.username|customer\.phoneNumber/)
})
