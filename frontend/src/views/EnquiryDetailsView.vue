<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CircleAlert,
  Info,
  LoaderCircle,
  LogOut,
  RotateCw,
} from '@lucide/vue'

import PortalLayout from '@/components/PortalLayout.vue'
import {
  getApiErrorMessage,
  getCurrentCustomer,
  getEnquiry,
} from '@/services/api'
import {
  ENQUIRY_TRACKER_STAGES,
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

const fullName = computed(() => {
  if (!customer.value) return ''
  return `${customer.value.firstName || ''} ${customer.value.lastName || ''}`.trim() || customer.value.email || ''
})

const referenceLabel = computed(() => enquiry.value?.reference || enquiry.value?.id || '')
const stageLabel = computed(() => getStageLabel(enquiry.value))
const trackerIndex = computed(() => getStageTrackerIndex(enquiry.value?.stage))
const isOutcome = computed(() => isOutcomeStage(enquiry.value?.stage))
const stageChipClass = computed(() => `fc-chip--${getStageBadgeVariant(enquiry.value)}`)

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

onMounted(loadDetails)
</script>

<template>
  <PortalLayout context="Enquiry summary" home-to="/dashboard">
    <template #actions>
      <span v-if="fullName" class="fc-header__who">{{ fullName }}</span>
      <RouterLink to="/dashboard" class="fc-btn fc-btn--secondary">My enquiries</RouterLink>
      <button type="button" class="fc-btn fc-btn--secondary" :disabled="loggingOut" @click="handleLogout">
        <LoaderCircle v-if="loggingOut" class="fc-spin" :size="16" aria-hidden="true" />
        <LogOut v-else :size="16" aria-hidden="true" />
        {{ loggingOut ? 'Logging out…' : 'Log out' }}
      </button>
    </template>

    <div class="enquiry-detail">
      <RouterLink to="/dashboard" class="fc-link enquiry-back">&larr; Back to my enquiries</RouterLink>

      <div v-if="logoutError" class="fc-alert fc-alert--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ logoutError }}</p>
      </div>

      <div v-if="loading" class="fc-card fc-row-wrap" role="status">
        <LoaderCircle class="fc-spin" :size="18" aria-hidden="true" />
        <span>Loading enquiry details…</span>
      </div>

      <div v-else-if="loadError" class="fc-stack-s" role="alert">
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

      <template v-else-if="enquiry">
        <div class="enquiry-detail__heading">
          <div>
            <h1 class="fc-h1">{{ enquiry.loan_type }} · {{ formatRupees(enquiry.amount) }}</h1>
            <p class="fc-note">
              {{ referenceLabel }} · started {{ formatDate(enquiry.created) }} · updated {{ formatDate(enquiry.updated) }}
            </p>
          </div>
          <div class="fc-row-wrap">
            <span v-if="enquiry.action_needed" class="fc-chip fc-chip--wait">Action needed</span>
            <span class="fc-chip" :class="stageChipClass">{{ stageLabel }}</span>
          </div>
        </div>

        <div v-if="!isOutcome" class="detail-progress" aria-label="Enquiry stage">
          <div
            v-for="(stage, index) in ENQUIRY_TRACKER_STAGES"
            :key="stage.key"
            :class="{
              'is-done': index < trackerIndex,
              'is-current': index === trackerIndex,
            }"
          >
            <span></span>
            <small>{{ stage.label }}</small>
          </div>
        </div>

        <div v-else class="fc-card" role="status">
          <strong>{{ stageLabel }}</strong>
          <p class="fc-note" style="margin-top: 4px">
            This enquiry is no longer active. Contact our team if you would like to discuss a fresh request.
          </p>
        </div>

        <div v-if="enquiry.action_needed" class="fc-alert fc-alert--info" role="status">
          <Info :size="18" aria-hidden="true" />
          <div>
            <p class="fc-alert__title">Action needed on your enquiry</p>
            <p>Our team needs additional details or documents to move this enquiry forward and will contact you directly.</p>
          </div>
        </div>

        <section class="detail-section" aria-labelledby="summary-title">
          <div>
            <h2 id="summary-title" class="fc-h2">Enquiry summary</h2>
            <p class="fc-note">Submitted enquiries are read-only in this portal.</p>
          </div>

          <div class="fc-list">
            <div v-for="row in summaryRows" :key="row.label" class="fc-row">
              <span class="fc-row__label">{{ row.label }}</span>
              <span class="fc-row__value">{{ row.value }}</span>
            </div>
          </div>
        </section>
      </template>
    </div>
  </PortalLayout>
</template>

<style scoped>
.enquiry-detail { display: flex; flex-direction: column; gap: 20px; }
.enquiry-back { align-self: flex-start; text-decoration: none; font-size: 14px; }
.enquiry-detail__heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.enquiry-detail__heading .fc-h1 { margin-bottom: 6px; }
.detail-progress { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
.detail-progress span { display: block; height: 6px; border-radius: 99px; background: var(--fc-line); }
.detail-progress .is-done span { background: var(--fc-green); }
.detail-progress .is-current span { background: var(--fc-blue); }
.detail-progress small { display: block; margin-top: 6px; color: var(--fc-muted); font-size: 12px; }
.detail-progress .is-current small { color: var(--fc-blue-deep); font-weight: 600; }
.detail-section { display: flex; flex-direction: column; gap: 10px; }
.detail-section h2 { margin-bottom: 4px; }
.detail-section .fc-note { margin: 0; }
@media (max-width: 600px) {
  .enquiry-detail__heading { flex-direction: column; }
  .detail-progress { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .detail-progress small { font-size: 11px; }
}
</style>
