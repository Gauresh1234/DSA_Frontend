<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CircleAlert,
  Info,
  LoaderCircle,
  RotateCw,
} from '@lucide/vue'

import CustomerShell from '@/components/dashboard/CustomerShell.vue'
import StageTracker from '@/components/dashboard/StageTracker.vue'
import { getLoanTypeVisual } from '@/components/dashboard/loanTypeVisuals'
import {
  getApiErrorMessage,
  getCurrentCustomer,
  getEnquiry,
} from '@/services/api'
import { formatLoanAmount, getNextStepText } from '@/services/dashboardSummary'
import {
  getStageBadgeVariant,
  getStageLabel,
  getStageTrackerIndex,
  isOutcomeStage,
} from '@/services/enquiryStages'
import { logoutCustomerSession } from '@/services/session'

const route = useRoute()
const router = useRouter()

const customer = ref(null)
const enquiry = ref(null)
const loading = ref(true)
const loadError = ref('')
const loggingOut = ref(false)
const logoutError = ref('')

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function formatRupees(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) return '₹0'
  return rupeeFormatter.format(Math.round(num))
}

function formatDate(value) {
  if (!value) return 'just now'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function formatDateTime(value) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function formatTenure(months) {
  const totalMonths = Number(months)
  if (!Number.isFinite(totalMonths) || totalMonths <= 0) return 'Not specified'
  const years = Math.floor(totalMonths / 12)
  const rem = totalMonths % 12
  if (rem === 0 && years > 0) {
    return `${years} ${years === 1 ? 'year' : 'years'} (${totalMonths} months)`
  }
  return `${totalMonths} months`
}

const referenceLabel = computed(() => enquiry.value?.reference || enquiry.value?.id || '')
const stageLabel = computed(() => getStageLabel(enquiry.value))
const visual = computed(() => getLoanTypeVisual(enquiry.value?.loan_type))
const isOutcome = computed(() => isOutcomeStage(enquiry.value?.stage))
const stageChipClass = computed(() => `fc-chip--${getStageBadgeVariant(enquiry.value)}`)
const nextStepText = computed(() => {
  const item = enquiry.value
  if (!item) return ''
  // A stage this portal does not know yet has no line of its own.
  if (!item.action_needed && !isOutcome.value && getStageTrackerIndex(item.stage) < 0) {
    return 'Our team will update the stage here.'
  }
  return getNextStepText(item)
})

const summaryRows = computed(() => {
  const item = enquiry.value
  if (!item) return []

  const rows = [
    { label: 'Reference', value: referenceLabel.value },
    { label: 'Current stage', value: stageLabel.value },
    { label: 'Loan type', value: item.loan_type || 'Not specified' },
    { label: 'Loan purpose', value: item.loan_purpose || 'Not specified' },
    { label: 'Requested amount', value: formatRupees(item.amount) },
    { label: 'Tenure', value: formatTenure(item.tenure_months) },
    { label: 'City', value: item.city || 'Not specified' },
  ]

  if (item.state) rows.push({ label: 'State', value: item.state })
  if (item.income_profile) rows.push({ label: 'Income profile', value: item.income_profile })
  if (item.application_id) rows.push({ label: 'Application ID', value: item.application_id })

  rows.push({ label: 'Created', value: formatDateTime(item.created) })
  rows.push({ label: 'Last updated', value: formatDateTime(item.updated) })
  return rows
})

async function loadDetails() {
  loading.value = true
  loadError.value = ''

  try {
    const me = await getCurrentCustomer()
    if (!me?.success || !me.customer) {
      await router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    customer.value = me.customer

    enquiry.value = await getEnquiry(route.params.id)
  } catch (error) {
    if (error.response?.status === 401) {
      await router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    enquiry.value = null
    loadError.value = getApiErrorMessage(
      error,
      'We could not load this enquiry right now. Please try again.'
    )
  } finally {
    loading.value = false
  }
}

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  logoutError.value = ''

  try {
    const result = await logoutCustomerSession({ router })
    if (!result.ok) {
      logoutError.value = result.message
    }
  } finally {
    loggingOut.value = false
  }
}

function goToSection(id) {
  if (id === 'new') {
    router.push({ name: 'NewEnquiry' })
    return
  }
  router.push({ name: 'CustomerDashboard', hash: `#${id}` })
}

onMounted(loadDetails)
</script>

<template>
  <CustomerShell :customer="customer" :logging-out="loggingOut" @navigate="goToSection" @logout="handleLogout">
    <RouterLink to="/dashboard" class="fc-link dt-back">&larr; Back to my enquiries</RouterLink>

    <div v-if="logoutError" class="fc-alert fc-alert--error" role="alert">
      <CircleAlert :size="18" aria-hidden="true" />
      <p>{{ logoutError }}</p>
    </div>

    <div v-if="loading" class="db-card fc-row-wrap" role="status">
      <LoaderCircle class="fc-spin" :size="18" aria-hidden="true" />
      <span>Loading enquiry details…</span>
    </div>

    <div v-else-if="loadError" class="db-card fc-stack-s" role="alert">
      <div class="fc-alert fc-alert--error">
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ loadError }}</p>
      </div>
      <div>
        <button type="button" class="fc-btn" @click="loadDetails">
          <RotateCw :size="16" aria-hidden="true" />
          Try again
        </button>
      </div>
    </div>

    <div v-else-if="enquiry" class="dt-cols">
      <div class="dt-main">
        <section class="db-card" aria-labelledby="enquiry-title">
          <div class="dt-head" :style="{ '--c': visual.color, '--s': visual.soft }">
            <span class="dt-icon"><component :is="visual.icon" :size="22" aria-hidden="true" /></span>
            <div>
              <h1 id="enquiry-title" class="dt-title">
                <span>{{ enquiry.loan_type }}</span>
                {{ formatLoanAmount(enquiry.amount) }}
              </h1>
              <p class="dt-meta">
                {{ referenceLabel }} · started {{ formatDate(enquiry.created) }} · updated {{ formatDate(enquiry.updated) }}
              </p>
            </div>
            <div class="dt-chips">
              <span v-if="enquiry.action_needed" class="fc-chip fc-chip--wait">Action needed</span>
              <span class="fc-chip" :class="stageChipClass">{{ stageLabel }}</span>
            </div>
          </div>

          <StageTracker v-if="!isOutcome" :stage="enquiry.stage" />

          <div v-if="enquiry.action_needed" class="dt-next dt-next--waiting" role="status">
            <Info :size="18" aria-hidden="true" />
            <p>
              <b>Action needed on your enquiry.</b>
              We need additional details or documents to move it forward. {{ nextStepText }}
            </p>
          </div>
          <div v-else class="dt-next" role="status">
            <p>
              <b v-if="!isOutcome && enquiry.stage !== 'disbursed'">What happens next:</b>
              {{ nextStepText }}
              <template v-if="isOutcome">Contact our team if you would like to discuss a fresh request.</template>
            </p>
          </div>
        </section>

        <section class="db-card" aria-labelledby="summary-title">
          <h2 id="summary-title" class="fc-h2">Enquiry summary</h2>
          <p class="fc-note dt-readonly">Submitted enquiries are read-only in this portal.</p>
          <dl class="dt-rows">
            <div v-for="row in summaryRows" :key="row.label">
              <dt>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            </div>
          </dl>
        </section>
      </div>

      <aside class="dt-side">
        <div class="db-card fc-stack-xs">
          <h2 class="fc-h2">Looking for another loan?</h2>
          <p class="fc-note">Start a new enquiry in three short steps.</p>
          <button type="button" class="fc-btn fc-btn--block" @click="goToSection('new')">+ New enquiry</button>
        </div>
        <div class="db-help">
          <b>Need help?</b>
          <p>Verification, passwords and locked accounts.</p>
          <RouterLink to="/help" class="fc-link">Open the help centre →</RouterLink>
        </div>
      </aside>
    </div>
  </CustomerShell>
</template>

<style scoped>
.dt-back { align-self: flex-start; text-decoration: none; font-size: 14px; }
.dt-cols { display: grid; grid-template-columns: minmax(0, 1fr) 340px; align-items: start; gap: 22px; }
.dt-main, .dt-side { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.dt-head { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
.dt-icon { display: grid; flex: none; place-items: center; width: 46px; height: 46px; border-radius: 13px; color: var(--c); background: var(--s); }
.dt-title { font-family: var(--fc-display); font-size: 26px; font-weight: 600; line-height: 1.25; }
.dt-title span { display: block; color: var(--fc-muted); font-family: var(--fc-body, inherit); font-size: 13px; font-weight: 400; }
.dt-meta { color: var(--fc-muted); font-size: 12.5px; overflow-wrap: anywhere; }
.dt-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
.dt-next { display: flex; align-items: flex-start; gap: 10px; margin-top: 18px; padding: 13px 16px; border-radius: 12px; color: var(--fc-ink-2); background: var(--fc-page); font-size: 14px; line-height: 1.55; }
.dt-next b { color: var(--fc-ink); }
.dt-next--waiting { color: var(--fc-amber-ink); background: var(--fc-amber-soft); }
.dt-next--waiting b { color: var(--fc-amber-ink); }
.dt-next svg { flex: none; margin-top: 2px; }
.dt-readonly { margin: 2px 0 0; }
.dt-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 24px; margin: 8px 0 0; }
.dt-rows div { padding: 11px 0; border-bottom: 1px solid var(--fc-line-soft); }
.dt-rows dt { color: var(--fc-muted); font-size: 12px; }
.dt-rows dd { margin: 2px 0 0; overflow-wrap: anywhere; font-size: 14px; font-weight: 600; }
@media (max-width: 960px) {
  .dt-cols { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 640px) {
  .dt-icon { display: none; }
  .dt-title { font-size: 22px; }
  .dt-chips { width: 100%; margin-left: 0; }
  .dt-rows { grid-template-columns: minmax(0, 1fr); }
}
</style>
