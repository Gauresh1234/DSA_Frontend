<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import {
  Check,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  LogOut,
} from '@lucide/vue'

import ConfirmLeaveDialog from '@/components/ConfirmLeaveDialog.vue'
import PortalLayout from '@/components/PortalLayout.vue'
import { PORTAL_CONSENT } from '@/config/consent'
import {
  CONTACT_METHODS,
  CONTACT_TIMES,
  INCOME_PROFILES,
  INDIAN_STATES,
  LOAN_TYPES,
  getPurposesForLoanType,
  isValidContactMethod,
  isValidContactTime,
  isValidIncomeProfile,
  isValidIndianState,
  isValidLoanPurpose,
  isValidLoanType,
} from '@/config/loanCatalog'
import {
  createEnquiry,
  getApiErrorMessage,
  getCurrentCustomer,
} from '@/services/api'
import { formatAmountInWords } from '@/services/amountInWords'
import { clearDashboardSnapshot } from '@/services/dashboardSnapshot'
import { applyPrefill, describePrefill, loadEnquiryPrefill } from '@/services/enquiryPrefill'
import { logoutCustomerSession } from '@/services/session'
import { hasChangedAnswers } from '@/services/unsavedAnswers'

const route = useRoute()
const router = useRouter()

const STEPS = [
  { key: 'loan', title: 'Loan requirement' },
  { key: 'profile', title: 'Your profile & preferences' },
  { key: 'review', title: 'Review & submit' },
]

const step = ref(0)
const loadingProfile = ref(true)
const submitting = ref(false)
const loggingOut = ref(false)
const customer = ref(null)

const errorMessage = ref('')
const logoutError = ref('')
const submittedEnquiry = ref(null)
const prefilledNote = ref('')
const leaveDialogOpen = ref(false)

const form = reactive({
  loan_type: LOAN_TYPES[0],
  loan_purpose: getPurposesForLoanType(LOAN_TYPES[0])[0] || '',
  amount: '',
  years: '',
  city: '',
  state: '',
  income_profile: '',
  preferred_contact_method: '',
  preferred_contact_time: '',
  referral_code: '',
outstanding_balance: '',
top_up_amount: '',
  consentAccepted: false,
})

const fieldErrors = reactive({
  loan_type: '',
  loan_purpose: '',
  amount: '',
  years: '',
  city: '',
  state: '',
  income_profile: '',
  preferred_contact_method: '',
  preferred_contact_time: '',
  consentAccepted: '',
})

/* What the form held before the customer typed anything. */
let startAnswers = {}
let resolveLeave = null

async function prefillFromLastEnquiry() {
  if (!customer.value) return
  const filled = applyPrefill(form, await loadEnquiryPrefill())
  for (const key of filled) startAnswers[key] = form[key]
  prefilledNote.value = describePrefill(filled)
}

function hasUnsavedAnswers() {
  return !submittedEnquiry.value && hasChangedAnswers(form, startAnswers)
}

function askToLeave() {
  resolveLeave?.(false)
  leaveDialogOpen.value = true
  return new Promise(resolve => {
    resolveLeave = resolve
  })
}

function answerLeave(leave) {
  leaveDialogOpen.value = false
  resolveLeave?.(leave)
  resolveLeave = null
}

/* A redirect to Login means the session has ended, so there is nothing to keep them for. */
onBeforeRouteLeave(to => (to.name === 'Login' || !hasUnsavedAnswers() ? true : askToLeave()))

/* Reload or closing the tab: the browser shows its own warning. */
function warnBeforeUnload(event) {
  if (!hasUnsavedAnswers()) return
  event.preventDefault()
  event.returnValue = ''
}

const availablePurposes = computed(() => getPurposesForLoanType(form.loan_type))
const isBalanceTransfer = computed(() =>
  ['Balance Transfer', 'Balance Transfer + Top-up']
    .includes(form.loan_purpose)
)

const isTopUpPurpose = computed(() =>
  ['Balance Transfer + Top-up', 'Home Loan Top-up']
    .includes(form.loan_purpose)
)

const requiresNormalAmount = computed(() =>
  ![
    'Balance Transfer',
    'Balance Transfer + Top-up',
    'Home Loan Top-up',
  ].includes(form.loan_purpose)
)

const calculatedLoanAmount = computed(() => {
  switch (form.loan_purpose) {
    case 'Balance Transfer':
      return Number(form.outstanding_balance) || 0

    case 'Balance Transfer + Top-up':
      return (
        (Number(form.outstanding_balance) || 0) +
        (Number(form.top_up_amount) || 0)
      )

    case 'Home Loan Top-up':
      return Number(form.top_up_amount) || 0

    default:
      return Number(form.amount) || 0
  }
})
const fullName = computed(() => {
  if (!customer.value) return ''
  return `${customer.value.firstName || ''} ${customer.value.lastName || ''}`.trim() || customer.value.email || ''
})

const tenureMonths = computed(() => {
  const yrs = Number(form.years)
  if (!Number.isInteger(yrs) || yrs < 1 || yrs > 30) return 0
  return yrs * 12
})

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

watch(
  () => form.loan_type,
  newType => {
    fieldErrors.loan_type = ''
    fieldErrors.loan_purpose = ''
    const valid = getPurposesForLoanType(newType)
    if (!valid.includes(form.loan_purpose)) {
      form.loan_purpose = valid.length === 1 ? valid[0] : ''
    }
  }
)

function clearFieldError(field) {
  fieldErrors[field] = ''
}

function applyCalculatorQuery() {
  const queryType = String(route.query.loan_type || '').trim()
  if (isValidLoanType(queryType)) {
    form.loan_type = queryType
    const purposes = getPurposesForLoanType(queryType)
    form.loan_purpose = purposes.length === 1 ? purposes[0] : ''
  }
const queryPurpose = String(route.query.loan_purpose || '').trim()

if (isValidLoanPurpose(form.loan_type, queryPurpose)) {
  form.loan_purpose = queryPurpose
}

const queryOutstanding = Number(route.query.outstanding_balance)

if (Number.isFinite(queryOutstanding) && queryOutstanding > 0) {
  form.outstanding_balance = String(Math.round(queryOutstanding))
}

const queryTopUp = Number(route.query.top_up_amount)

if (Number.isFinite(queryTopUp) && queryTopUp > 0) {
  form.top_up_amount = String(Math.round(queryTopUp))
}
  const queryAmount = Number(route.query.amount)
  if (Number.isFinite(queryAmount) && queryAmount > 0) {
    form.amount = String(Math.round(queryAmount))
  }

  const queryYears = Number(route.query.years)
  if (Number.isInteger(queryYears) && queryYears >= 1 && queryYears <= 30) {
    form.years = String(queryYears)
  }
}

async function loadCustomerProfile() {
  loadingProfile.value = true
  try {
    const me = await getCurrentCustomer()
    if (!me?.success || !me.customer) {
      await router.replace({ name: 'Login', query: { redirect: '/enquiries/new' } })
      return
    }
    customer.value = me.customer
  } catch (error) {
    errorMessage.value = getApiErrorMessage(
      error,
      'We could not verify your customer session. Please refresh or log in again.'
    )
  } finally {
    loadingProfile.value = false
  }
}

function validateStepOne() {
  fieldErrors.loan_type = ''
  fieldErrors.loan_purpose = ''
  fieldErrors.amount = ''
  fieldErrors.years = ''

  if (!isValidLoanType(form.loan_type)) {
    fieldErrors.loan_type = 'Select a valid loan type.'
  }

  if (!isValidLoanPurpose(form.loan_type, form.loan_purpose)) {
    fieldErrors.loan_purpose = 'Select a valid loan purpose.'
  }

  const outstanding = Number(form.outstanding_balance)
  const topUp = Number(form.top_up_amount)
  const normalAmount = Number(form.amount)

  if (requiresNormalAmount.value) {
    if (
      !String(form.amount).trim() ||
      !Number.isFinite(normalAmount) ||
      normalAmount <= 0
    ) {
      fieldErrors.amount = 'Enter a loan amount greater than ₹0.'
    }
  }

  if (isBalanceTransfer.value) {
    if (
      !String(form.outstanding_balance).trim() ||
      !Number.isFinite(outstanding) ||
      outstanding <= 0
    ) {
      fieldErrors.amount = 'Enter the existing outstanding balance.'
    }
  }

  if (isTopUpPurpose.value) {
    if (
      !String(form.top_up_amount).trim() ||
      !Number.isFinite(topUp) ||
      topUp <= 0
    ) {
      fieldErrors.amount = 'Enter a top-up amount greater than ₹0.'
    }
  }

  if (!Number.isFinite(calculatedLoanAmount.value) ||
      calculatedLoanAmount.value <= 0) {
    fieldErrors.amount = 'Enter a valid loan amount.'
  }

  const years = Number(form.years)

  if (
    !String(form.years).trim() ||
    !Number.isInteger(years) ||
    years < 1 ||
    years > 30
  ) {
    fieldErrors.years = 'Enter a tenure between 1 and 30 years.'
  }

  return !(
    fieldErrors.loan_type ||
    fieldErrors.loan_purpose ||
    fieldErrors.amount ||
    fieldErrors.years
  )
}
   

function validateStepTwo() {
  fieldErrors.city = ''
  fieldErrors.state = ''
  fieldErrors.income_profile = ''
  fieldErrors.preferred_contact_method = ''
  fieldErrors.preferred_contact_time = ''

  if (!String(form.city || '').trim()) {
    fieldErrors.city = 'Enter your city.'
  }

  if (!isValidIndianState(form.state)) {
    fieldErrors.state = 'Select your state or union territory.'
  }

  if (!isValidIncomeProfile(form.income_profile)) {
    fieldErrors.income_profile = 'Select your income profile.'
  }

  if (form.preferred_contact_method && !isValidContactMethod(form.preferred_contact_method)) {
    fieldErrors.preferred_contact_method = 'Select a valid contact method.'
  }

  if (form.preferred_contact_time && !isValidContactTime(form.preferred_contact_time)) {
    fieldErrors.preferred_contact_time = 'Select a valid contact time.'
  }

  return !(
    fieldErrors.city ||
    fieldErrors.state ||
    fieldErrors.income_profile ||
    fieldErrors.preferred_contact_method ||
    fieldErrors.preferred_contact_time
  )
}

function goNext() {
  errorMessage.value = ''

  if (step.value === 0) {
    if (!validateStepOne()) return
    step.value = 1
    return
  }

  if (step.value === 1) {
    if (!validateStepTwo()) return
    step.value = 2
  }
}

function goBack() {
  errorMessage.value = ''
  if (step.value > 0) {
    step.value -= 1
  }
}

function jumpToStep(targetStep) {
  errorMessage.value = ''
  if (targetStep === step.value) return
  if (targetStep < step.value) {
    step.value = targetStep
    return
  }
  if (targetStep >= 1 && !validateStepOne()) return
  if (targetStep >= 2 && !validateStepTwo()) return
  step.value = targetStep
}

async function handleSubmit() {
  if (submitting.value) return

  errorMessage.value = ''
  fieldErrors.consentAccepted = ''

  if (!validateStepOne()) {
    step.value = 0
    return
  }
  if (!validateStepTwo()) {
    step.value = 1
    return
  }
  if (!form.consentAccepted) {
    fieldErrors.consentAccepted = 'Tick the consent box before submitting your enquiry.'
    return
  }

  const payload = {
    loan_type: form.loan_type,
    loan_purpose: form.loan_purpose,
    amount: Math.round(calculatedLoanAmount.value),
    tenure_months: Number(form.years) * 12,
    city: form.city.trim(),
    state: form.state,
    income_profile: form.income_profile,
    consent: {
      accepted: true,
      version: PORTAL_CONSENT.version,
    },
  }

  if (form.preferred_contact_method) {
    payload.preferred_contact_method = form.preferred_contact_method
  }
  if (form.preferred_contact_time) {
    payload.preferred_contact_time = form.preferred_contact_time
  }
  const cleanReferral = form.referral_code.trim()
  if (cleanReferral) {
    payload.referral_code = cleanReferral
  }
if (isBalanceTransfer.value) {
  payload.outstanding_balance = Math.round(
    Number(form.outstanding_balance)
  )
}

if (isTopUpPurpose.value) {
  payload.top_up_amount = Math.round(
    Number(form.top_up_amount)
  )
}

  submitting.value = true

  try {
    submittedEnquiry.value = await createEnquiry(payload)
    // The remembered dashboard list is now out of date.
    clearDashboardSnapshot()
  } catch (error) {
    errorMessage.value = getApiErrorMessage(
      error,
      'Unable to submit your enquiry. Please check your details and try again.'
    )
  } finally {
    submitting.value = false
  }
}

function startAnotherEnquiry() {
  submittedEnquiry.value = null
  errorMessage.value = ''
  step.value = 0
  form.loan_type = LOAN_TYPES[0]
  form.loan_purpose = ''
  form.amount = ''
  form.years = ''
  form.city = ''
  form.state = ''
  form.income_profile = ''
  form.preferred_contact_method = ''
  form.preferred_contact_time = ''
  form.referral_code = ''
  form.consentAccepted = false
  Object.keys(fieldErrors).forEach(key => {
    fieldErrors[key] = ''
  })
  startAnswers = { ...form }
  prefilledNote.value = ''
  prefillFromLastEnquiry()
}

async function handleLogout() {
  if (loggingOut.value) return
  // Ask before ending the session; afterwards there is nothing to come back to.
  if (hasUnsavedAnswers() && !(await askToLeave())) return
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

onMounted(() => {
  applyCalculatorQuery()
  startAnswers = { ...form }
  window.addEventListener('beforeunload', warnBeforeUnload)
  loadCustomerProfile().then(prefillFromLastEnquiry)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', warnBeforeUnload)
})
</script>

<template>
  <PortalLayout context="New loan enquiry" home-to="/dashboard">
    <template #actions>
      <span v-if="fullName" class="fc-header__who">{{ fullName }}</span>
      <RouterLink to="/dashboard" class="fc-btn fc-btn--secondary">My enquiries</RouterLink>
      <button type="button" class="fc-btn fc-btn--secondary" :disabled="loggingOut" @click="handleLogout">
        <LoaderCircle v-if="loggingOut" class="fc-spin" :size="16" aria-hidden="true" />
        <LogOut v-else :size="16" aria-hidden="true" />
        {{ loggingOut ? 'Logging out…' : 'Log out' }}
      </button>
    </template>

    <template v-if="!submittedEnquiry" #nav>
      <div class="fc-card fc-nav__summary">
        <span class="fc-nav__summary-label">New enquiry</span>
        <strong class="fc-nav__summary-title">{{ form.loan_type }}</strong>
        <span class="fc-nav__summary-meta">
          <template v-if="Number(form.amount) > 0">{{ formatRupees(form.amount) }}</template>
          <template v-if="Number(form.amount) > 0 && tenureMonths"> · </template>
          <template v-if="tenureMonths">{{ form.years }} {{ Number(form.years) === 1 ? 'year' : 'years' }}</template>
        </span>
      </div>

      <ol class="fc-steps" aria-label="Enquiry steps">
        <li v-for="(item, index) in STEPS" :key="item.key">
          <button
            type="button"
            class="fc-step"
            :class="{
              'is-current': step === index,
              'is-done': step > index,
            }"
            :aria-current="step === index ? 'step' : undefined"
            @click="jumpToStep(index)"
          >
            <span class="fc-step__dot">
              <Check v-if="step > index" :size="14" :stroke-width="3" aria-hidden="true" />
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span>{{ item.title }}</span>
          </button>
        </li>
      </ol>

      <p class="fc-note">Your answers stay only on this page until you submit.</p>
    </template>

    <div class="fc-stack">
      <div v-if="logoutError" class="fc-alert fc-alert--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ logoutError }}</p>
      </div>

      <div v-if="loadingProfile" class="fc-card fc-row-wrap" role="status">
        <LoaderCircle class="fc-spin" :size="18" aria-hidden="true" />
        <span>Loading your profile…</span>
      </div>

      <template v-else-if="submittedEnquiry">
        <div class="fc-card fc-card--ok fc-stack-s" role="status">
          <p class="fc-row-wrap fc-strong" style="margin: 0; color: var(--fc-green-ink)">
            <CircleCheck :size="22" aria-hidden="true" />
            Enquiry submitted
          </p>
          <h1 class="fc-h1">Reference {{ submittedEnquiry.reference || submittedEnquiry.id }}</h1>
          <p class="fc-sub" style="margin-top: 0">
            We received your {{ form.loan_type.toLowerCase() }} enquiry for {{ formatRupees(form.amount) }}.
            Our team will review it and reach out if any details or documents are needed.
          </p>
          <div class="fc-list">
            <div class="fc-row">
              <span class="fc-row__label">Reference</span>
              <span class="fc-row__value">{{ submittedEnquiry.reference || submittedEnquiry.id }}</span>
            </div>
            <div class="fc-row">
              <span class="fc-row__label">Current stage</span>
              <span class="fc-row__value">Enquiry received</span>
            </div>
            <div class="fc-row">
              <span class="fc-row__label">Loan type</span>
              <span class="fc-row__value">{{ form.loan_type }} · {{ form.loan_purpose }}</span>
            </div>
          </div>
          <div class="fc-row-wrap">
            <RouterLink to="/dashboard" class="fc-btn">My enquiries</RouterLink>
            <button type="button" class="fc-btn fc-btn--secondary" @click="startAnotherEnquiry">
              Start another enquiry
            </button>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="fc-split">
          <div>
            <p class="fc-note">Step {{ step + 1 }} of {{ STEPS.length }}</p>
            <h1 class="fc-h1">{{ STEPS[step].title }}</h1>
          </div>
        </div>

        <div v-if="errorMessage" class="fc-alert fc-alert--error" role="alert">
          <CircleAlert :size="18" aria-hidden="true" />
          <p>{{ errorMessage }}</p>
        </div>

        <!-- Step 1: Loan requirements -->
        <form v-if="step === 0" class="fc-form fc-pane" novalidate @submit.prevent="goNext">
          <div class="fc-grid-2">
            <div class="fc-field">
              <label for="loan-type" class="fc-label">Loan type</label>
              <select
                id="loan-type"
                v-model="form.loan_type"
                class="fc-input"
                name="loan_type"
                :aria-invalid="fieldErrors.loan_type ? 'true' : 'false'"
                :aria-describedby="fieldErrors.loan_type ? 'loan-type-error' : undefined"
              >
                <option v-for="typeName in LOAN_TYPES" :key="typeName" :value="typeName">
                  {{ typeName }}
                </option>
              </select>
              <p v-if="fieldErrors.loan_type" id="loan-type-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.loan_type }}
              </p>
            </div>

            <div class="fc-field">
              <label for="loan-purpose" class="fc-label">Loan purpose</label>
              <select
                id="loan-purpose"
                v-model="form.loan_purpose"
                class="fc-input"
                name="loan_purpose"
                :aria-invalid="fieldErrors.loan_purpose ? 'true' : 'false'"
                :aria-describedby="fieldErrors.loan_purpose ? 'loan-purpose-error' : undefined"
                @change="clearFieldError('loan_purpose')"
              >
                <option value="">Select loan purpose</option>
                <option v-for="purpose in availablePurposes" :key="purpose" :value="purpose">
                  {{ purpose }}
                </option>
              </select>
              <p v-if="fieldErrors.loan_purpose" id="loan-purpose-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.loan_purpose }}
              </p>
            </div>
          </div>

          <div class="fc-grid-2">
            <!-- Normal loan amount -->
<div v-if="requiresNormalAmount" class="fc-field">
  <label for="loan-amount" class="fc-label">
    Loan amount (₹)
  </label>

  <input
    id="loan-amount"
    v-model="form.amount"
    class="fc-input"
    type="number"
    min="1"
    step="1"
    placeholder="e.g. 5000000"
    @input="clearFieldError('amount')"
  />
</div>

<!-- Outstanding balance -->
<div v-if="isBalanceTransfer" class="fc-field">
  <label for="outstanding-balance" class="fc-label">
    Existing outstanding balance (₹)
  </label>

  <input
    id="outstanding-balance"
    v-model="form.outstanding_balance"
    class="fc-input"
    type="number"
    min="1"
    placeholder="Enter outstanding balance"
    @input="clearFieldError('amount')"
  />
</div>

<!-- Top-up amount -->
<div v-if="isTopUpPurpose" class="fc-field">
  <label for="top-up-amount" class="fc-label">
    Additional top-up amount (₹)
  </label>

  <input
    id="top-up-amount"
    v-model="form.top_up_amount"
    class="fc-input"
    type="number"
    min="1"
    placeholder="Enter top-up amount"
    @input="clearFieldError('amount')"
  />
</div>

<div class="fc-field">
  <label class="fc-label">Calculated loan amount</label>
  <strong>{{ formatRupees(calculatedLoanAmount) }}</strong>

  <p class="fc-hint">
    This is the amount that will be used for your enquiry.
  </p>

  <p v-if="fieldErrors.amount" class="fc-error">
    <CircleAlert :size="14" aria-hidden="true" />
    {{ fieldErrors.amount }}
  </p>
</div>
             

            <div class="fc-field">
              <label for="loan-years" class="fc-label">Preferred tenure (years)</label>
              <input
                id="loan-years"
                v-model="form.years"
                class="fc-input"
                type="number"
                name="years"
                inputmode="numeric"
                min="1"
                max="30"
                step="1"
                placeholder="e.g. 20"
                :aria-invalid="fieldErrors.years ? 'true' : 'false'"
                :aria-describedby="fieldErrors.years ? 'loan-years-error' : 'loan-years-hint'"
                @input="clearFieldError('years')"
              />
              <p id="loan-years-hint" class="fc-hint">
                <template v-if="tenureMonths">{{ tenureMonths }} months (1 to 30 years)</template>
                <template v-else>1 to 30 years (converted to months on submission)</template>
              </p>
              <p v-if="fieldErrors.years" id="loan-years-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.years }}
              </p>
            </div>
          </div>

          <div class="fc-form-foot">
            <RouterLink to="/dashboard" class="fc-btn fc-btn--secondary">Cancel</RouterLink>
            <button type="submit" class="fc-btn">Continue</button>
          </div>
        </form>

        <!-- Step 2: Profile & preferences -->
        <form v-else-if="step === 1" class="fc-form fc-pane" novalidate @submit.prevent="goNext">
          <div class="fc-card fc-stack-xs">
            <span class="fc-label">Contact details from your account</span>
            <div class="fc-list">
              <div class="fc-row">
                <span class="fc-row__label">Name</span>
                <span class="fc-row__value">{{ fullName || 'Customer' }}</span>
              </div>
              <div class="fc-row">
                <span class="fc-row__label">Email</span>
                <span class="fc-row__value">{{ customer?.email || 'Not set' }}</span>
              </div>
              <div class="fc-row">
                <span class="fc-row__label">Mobile</span>
                <span class="fc-row__value">{{ customer?.mobile || 'Not set' }}</span>
              </div>
            </div>
          </div>

          <p v-if="prefilledNote" class="fc-note" role="status">
            {{ prefilledNote }} filled in from your last enquiry. Please check before you continue.
          </p>

          <div class="fc-grid-2">
            <div class="fc-field">
              <label for="city" class="fc-label">City</label>
              <input
                id="city"
                v-model="form.city"
                class="fc-input"
                type="text"
                name="city"
                maxlength="100"
                placeholder="e.g. Pune"
                :aria-invalid="fieldErrors.city ? 'true' : 'false'"
                :aria-describedby="fieldErrors.city ? 'city-error' : undefined"
                @input="clearFieldError('city')"
              />
              <p v-if="fieldErrors.city" id="city-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.city }}
              </p>
            </div>

            <div class="fc-field">
              <label for="state" class="fc-label">State or union territory</label>
              <select
                id="state"
                v-model="form.state"
                class="fc-input"
                name="state"
                :aria-invalid="fieldErrors.state ? 'true' : 'false'"
                :aria-describedby="fieldErrors.state ? 'state-error' : undefined"
                @change="clearFieldError('state')"
              >
                <option value="">Select state or UT</option>
                <option v-for="stateName in INDIAN_STATES" :key="stateName" :value="stateName">
                  {{ stateName }}
                </option>
              </select>
              <p v-if="fieldErrors.state" id="state-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.state }}
              </p>
            </div>
          </div>

          <div class="fc-grid-2">
            <div class="fc-field">
              <label for="income-profile" class="fc-label">Income profile</label>
              <select
                id="income-profile"
                v-model="form.income_profile"
                class="fc-input"
                name="income_profile"
                :aria-invalid="fieldErrors.income_profile ? 'true' : 'false'"
                :aria-describedby="fieldErrors.income_profile ? 'income-profile-error' : undefined"
                @change="clearFieldError('income_profile')"
              >
                <option value="">Select income profile</option>
                <option v-for="profile in INCOME_PROFILES" :key="profile" :value="profile">
                  {{ profile }}
                </option>
              </select>
              <p v-if="fieldErrors.income_profile" id="income-profile-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.income_profile }}
              </p>
            </div>

            <div class="fc-field">
              <label for="referral-code" class="fc-label">Referral code <span class="fc-note">(optional)</span></label>
              <input
                id="referral-code"
                v-model="form.referral_code"
                class="fc-input"
                type="text"
                name="referral_code"
                maxlength="40"
                autocapitalize="characters"
                spellcheck="false"
                placeholder="e.g. AGT-0042"
              />
            </div>
          </div>

          <div class="fc-grid-2">
            <div class="fc-field">
              <label for="contact-method" class="fc-label">Preferred contact method <span class="fc-note">(optional)</span></label>
              <select
                id="contact-method"
                v-model="form.preferred_contact_method"
                class="fc-input"
                name="preferred_contact_method"
                @change="clearFieldError('preferred_contact_method')"
              >
                <option value="">No preference</option>
                <option v-for="method in CONTACT_METHODS" :key="method" :value="method">
                  {{ method }}
                </option>
              </select>
              <p v-if="fieldErrors.preferred_contact_method" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.preferred_contact_method }}
              </p>
            </div>

            <div class="fc-field">
              <label for="contact-time" class="fc-label">Preferred contact time <span class="fc-note">(optional)</span></label>
              <select
                id="contact-time"
                v-model="form.preferred_contact_time"
                class="fc-input"
                name="preferred_contact_time"
                @change="clearFieldError('preferred_contact_time')"
              >
                <option value="">No preference</option>
                <option v-for="slot in CONTACT_TIMES" :key="slot" :value="slot">
                  {{ slot }}
                </option>
              </select>
              <p v-if="fieldErrors.preferred_contact_time" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.preferred_contact_time }}
              </p>
            </div>
          </div>

          <div class="fc-form-foot">
            <button type="button" class="fc-btn fc-btn--secondary" @click="goBack">Back</button>
            <button type="submit" class="fc-btn">Continue</button>
          </div>
        </form>

        <!-- Step 3: Review & submit -->
        <form v-else class="fc-form fc-pane" novalidate :aria-busy="submitting" @submit.prevent="handleSubmit">
          <div class="fc-stack-s">
            <div class="fc-card fc-stack-xs">
              <div class="fc-split">
                <h2 class="fc-h2">Loan requirement</h2>
                <button type="button" class="fc-link" @click="jumpToStep(0)">Edit</button>
              </div>
              <div class="fc-list">
                <div class="fc-row">
                  <span class="fc-row__label">Loan type</span>
                  <span class="fc-row__value">{{ form.loan_type }}</span>
                </div>
                <div class="fc-row">
                  <span class="fc-row__label">Loan purpose</span>
                  <span class="fc-row__value">{{ form.loan_purpose }}</span>
                </div>
                <div class="fc-row">
                  <span class="fc-row__label">Amount</span>
                  <span class="fc-row__value">{{ formatRupees(form.amount) }}</span>
                </div>
                <div class="fc-row">
                  <span class="fc-row__label">Tenure</span>
                  <span class="fc-row__value">{{ form.years }} {{ Number(form.years) === 1 ? 'year' : 'years' }} ({{ tenureMonths }} months)</span>
                </div>
              </div>
            </div>

            <div class="fc-card fc-stack-xs">
              <div class="fc-split">
                <h2 class="fc-h2">Your profile & preferences</h2>
                <button type="button" class="fc-link" @click="jumpToStep(1)">Edit</button>
              </div>
              <div class="fc-list">
                <div class="fc-row">
                  <span class="fc-row__label">Applicant</span>
                  <span class="fc-row__value">{{ fullName }} ({{ customer?.mobile }})</span>
                </div>
                <div class="fc-row">
                  <span class="fc-row__label">Location</span>
                  <span class="fc-row__value">{{ form.city }}, {{ form.state }}</span>
                </div>
                <div class="fc-row">
                  <span class="fc-row__label">Income profile</span>
                  <span class="fc-row__value">{{ form.income_profile }}</span>
                </div>
                <div v-if="form.preferred_contact_method || form.preferred_contact_time" class="fc-row">
                  <span class="fc-row__label">Contact preference</span>
                  <span class="fc-row__value">
                    {{ [form.preferred_contact_method, form.preferred_contact_time].filter(Boolean).join(' · ') }}
                  </span>
                </div>
                <div v-if="form.referral_code.trim()" class="fc-row">
                  <span class="fc-row__label">Referral code</span>
                  <span class="fc-row__value">{{ form.referral_code.trim() }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="fc-field">
            <label class="fc-check">
              <input
                id="enquiry-consent"
                v-model="form.consentAccepted"
                type="checkbox"
                name="consentAccepted"
                :aria-invalid="fieldErrors.consentAccepted ? 'true' : 'false'"
                @change="clearFieldError('consentAccepted')"
              />
              <span>{{ PORTAL_CONSENT.enquiryText }}</span>
            </label>
            <p v-if="fieldErrors.consentAccepted" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.consentAccepted }}
            </p>
          </div>

          <div class="fc-form-foot">
            <button type="button" class="fc-btn fc-btn--secondary" :disabled="submitting" @click="goBack">
              Back
            </button>
            <button type="submit" class="fc-btn" :disabled="submitting">
              <LoaderCircle v-if="submitting" class="fc-spin" :size="18" aria-hidden="true" />
              {{ submitting ? 'Submitting…' : 'Submit enquiry' }}
            </button>
          </div>
        </form>
      </template>

      <ConfirmLeaveDialog :open="leaveDialogOpen" @stay="answerLeave(false)" @leave="answerLeave(true)" />
    </div>
  </PortalLayout>
</template>
