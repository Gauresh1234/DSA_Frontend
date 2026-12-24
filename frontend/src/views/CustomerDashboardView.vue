<script setup>
import {
  ref,
  reactive,
  computed,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount
} from 'vue'

import { useRoute, useRouter } from 'vue-router'
import {
  CircleAlert,
  LoaderCircle,
  RotateCw,
  TriangleAlert
} from '@lucide/vue'

import CustomerShell from '@/components/dashboard/CustomerShell.vue'
import EnquiryCard from '@/components/dashboard/EnquiryCard.vue'

import {
  getApiErrorMessage,
  getCurrentCustomer,
  getEnquiries,
  requestPasswordReset
} from '@/services/api'

import {
  ENQUIRY_GROUPS,
  formatLoanAmount,
  getDefaultGroup,
  getGreeting,
  getHeroSummary,
  groupEnquiries
} from '@/services/dashboardSummary'

import {
  getSnapshotToken,
  readDashboardSnapshot,
  rememberDashboardGroup,
  saveDashboardSnapshot
} from '@/services/dashboardSnapshot'

import { startSignedInPasswordReset } from '@/services/passwordResetHandoff'
import { getStageLabel } from '@/services/enquiryStages'
import { logoutCustomerSession } from '@/services/session'

const route = useRoute()
const router = useRouter()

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

const activeSection = ref('home')

/* Dashboard snapshot */
const restored = readDashboardSnapshot()

const customer = ref(restored?.customer ?? null)
const loading = ref(!restored)
const loadError = ref('')
const enquiriesLoading = ref(!restored)
const enquiryError = ref('')
const loggingOut = ref(false)
const logoutError = ref('')
const enquiries = ref(restored?.enquiries ?? [])
const activeGroup = ref(restored?.group ?? 'in_progress')

const resetSending = ref(false)
const resetRequestError = ref('')

/* Customer profile */
const greeting = getGreeting()

const fullName = computed(() =>
  customer.value
    ? `${customer.value.firstName || ''} ${customer.value.lastName || ''}`.trim()
    : ''
)

const groups = computed(() => groupEnquiries(enquiries.value))

const visibleEnquiries = computed(
  () => groups.value[activeGroup.value]
)

const attentionEnquiries = computed(() =>
  enquiries.value.filter(item => Boolean(item.action_needed))
)

const heroSummary = computed(() =>
  getHeroSummary(enquiries.value)
)

watch(activeGroup, rememberDashboardGroup)

/* Load customer and enquiries */
async function loadCustomer({ quiet = false } = {}) {
  const snapshotToken = getSnapshotToken()

  if (!quiet) {
    loading.value = true
    enquiriesLoading.value = true
  }

  loadError.value = ''
  enquiryError.value = ''

  try {
    const response = await getCurrentCustomer()

    if (!response.success || !response.customer) {
      router.replace({
        name: 'Login',
        query: { redirect: route.fullPath }
      })
      return
    }

    customer.value = response.customer

  } catch (error) {
    if (error.response?.status === 401) {
      router.replace({
        name: 'Login',
        query: { redirect: route.fullPath }
      })
      return
    }

    loadError.value = getApiErrorMessage(
      error,
      !error.response
        ? 'We could not reach FinConnect. Check your connection and try again.'
        : 'Unable to load your account right now.'
    )

    return

  } finally {
    loading.value = false
  }

  try {
    const response = await getEnquiries()

    enquiries.value = Array.isArray(response?.items)
      ? response.items
      : []

    if (!quiet) {
      activeGroup.value = getDefaultGroup(groups.value)
    }

    saveDashboardSnapshot(
      {
        customer: customer.value,
        enquiries: enquiries.value,
        group: activeGroup.value
      },
      snapshotToken
    )

  } catch (error) {
    enquiries.value = []

    enquiryError.value = getApiErrorMessage(
      error,
      'We could not load your enquiries. Retry when the backend is available.'
    )

  } finally {
    enquiriesLoading.value = false
  }
}

/* Logout */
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

/* Change password */
async function handleChangePassword() {
  if (resetSending.value) return

  const email = customer.value?.email

  if (!email) {
    router.push({ name: 'ForgotPassword' })
    return
  }

  resetSending.value = true
  resetRequestError.value = ''

  try {
    const response = await startSignedInPasswordReset({
      email,
      requestReset: requestPasswordReset,
      router
    })

    if (response?.success === false) {
      resetRequestError.value =
        response.message || 'Unable to send a verification code.'
    }

  } catch (error) {
    resetRequestError.value = getApiErrorMessage(
      error,
      'Unable to send a verification code right now.'
    )

  } finally {
    resetSending.value = false
  }
}

/* Navigation */
function startEnquiry() {
  router.push({ name: 'NewEnquiry' })
}

function viewEnquiry(id) {
  router.push({
    name: 'EnquiryDetails',
    params: { id }
  })
}

function goToSection(id) {
  if (id === 'new') {
    startEnquiry()
    return
  }

  const target = document.getElementById(id)

  if (!target) return

  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches

  target.scrollIntoView({
    behavior: reduceMotion ? 'auto' : 'smooth',
    block: 'start'
  })

  target.focus({ preventScroll: true })
  activeSection.value = id
}

async function openLinkedSection() {
  const id = route.hash.slice(1)

  if (!id || !customer.value) return

  await nextTick()

  goToSection(id)

  router.replace({ name: 'CustomerDashboard' })
}

/* Scroll handling */
let lastScrollY = 0

function handleScroll() {
  if (window.scrollY < lastScrollY && window.scrollY < 40) {
    activeSection.value = 'home'
  }

  lastScrollY = window.scrollY
}

/* --------------------------------------------------
   HOME LOAN EMI CALCULATOR
-------------------------------------------------- */

const calculatorPurposes = [
  'Purchase – New Property',
  'Purchase – Resale Property',
  'Self Construction',
  'Plot Purchase',
  'Home Extension',
  'Balance Transfer',
  'Balance Transfer + Top-up',
  'Home Loan Top-up'
]

const selectedProduct = ref('Home Loan')

const selectedPurpose = ref(calculatorPurposes[0])

const calc = reactive({
  amount: 2500000,
  outstandingBalance: 2000000,
  topUpAmount: 500000,
  rate: 8.75,
  years: 20
})

const LIMITS = {
  amount: {
    min: 0,
    max: 10000000,
    step: 10000
  },

  rate: {
    min: 0,
    max: 24,
    step: 0.1
  },

  years: {
    min: 1,
    max: 30,
    step: 1
  }
}

function clamp(value, { min, max }) {
  return Math.min(
    max,
    Math.max(min, Number(value) || min)
  )
}

/* Purpose-specific principal calculation */
const calculatedPrincipal = computed(() => {
  switch (selectedPurpose.value) {

    case 'Balance Transfer':
      return Number(calc.outstandingBalance) || 0

    case 'Balance Transfer + Top-up':
      return (
        (Number(calc.outstandingBalance) || 0) +
        (Number(calc.topUpAmount) || 0)
      )

    case 'Home Loan Top-up':
      return Number(calc.topUpAmount) || 0

    default:
      return Number(calc.amount) || 0
  }
})

/* EMI calculation */
const emi = computed(() => {
  const principal = calculatedPrincipal.value
  const rate = Number(calc.rate)
  const years = Number(calc.years)

  if (
    principal <= 0 ||
    rate < 0 ||
    years <= 0
  ) {
    return {
      months: 0,
      monthly: 0,
      total: 0,
      interest: 0
    }
  }

  const months = clamp(years, LIMITS.years) * 12

  const monthlyRate =
    clamp(rate, LIMITS.rate) / 12 / 100

  const monthly = monthlyRate === 0
    ? principal / months
    : (
        principal *
        monthlyRate *
        (1 + monthlyRate) ** months
      ) / (
        (1 + monthlyRate) ** months - 1
      )

  const total = monthly * months

  return {
    months,
    monthly,
    total,
    interest: total - principal
  }
})

/* Start enquiry with calculated values */
function startEnquiryWithEstimate() {
  const query = {
    loan_type: 'Home Loan',
    loan_purpose: selectedPurpose.value,
    amount: String(Math.round(calculatedPrincipal.value)),
    years: String(Math.round(Number(calc.years)))
  }

  if (
    selectedPurpose.value === 'Balance Transfer' ||
    selectedPurpose.value === 'Balance Transfer + Top-up'
  ) {
    query.outstanding_balance =
      String(calc.outstandingBalance)
  }

  if (
    selectedPurpose.value === 'Balance Transfer + Top-up' ||
    selectedPurpose.value === 'Home Loan Top-up'
  ) {
    query.top_up_amount = String(calc.topUpAmount)
  }

  router.push({
    name: 'NewEnquiry',
    query
  })
}

/* Animated EMI display */
const shownEmi = ref(0)

let emiFrame = 0

watch(
  () => emi.value.monthly,

  target => {
    cancelAnimationFrame(emiFrame)

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    const from = shownEmi.value

    if (reduceMotion || !from) {
      shownEmi.value = target
      return
    }

    const started = performance.now()
    const duration = 450

    const tick = now => {
      const progress = Math.min(
        1,
        (now - started) / duration
      )

      const eased = 1 - (1 - progress) ** 3

      shownEmi.value =
        from + (target - from) * eased

      if (progress < 1) {
        emiFrame = requestAnimationFrame(tick)
      }
    }

    emiFrame = requestAnimationFrame(tick)
  },

  { immediate: true }
)

/* Lifecycle */
onMounted(() => {
  window.addEventListener(
    'scroll',
    handleScroll,
    { passive: true }
  )

  loadCustomer({
    quiet: Boolean(restored)
  }).then(openLinkedSection)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)

  cancelAnimationFrame(emiFrame)
})
</script>
<template>
  <CustomerShell
    :customer="customer"
    :active="activeSection"
    :logging-out="loggingOut"
    @navigate="goToSection"
    @logout="handleLogout"
  >
    <!-- Loading -->
    <div
      v-if="loading"
      class="db-skeleton"
      role="status"
      aria-label="Loading your account"
    >
      <div class="db-skeleton__hero"></div>
      <div class="db-skeleton__block"></div>
    </div>

    <!-- Error -->
    <div
      v-else-if="loadError"
      class="db-card fc-stack-s"
      role="alert"
    >
      <div class="fc-alert fc-alert--error">
        <CircleAlert :size="18" aria-hidden="true" />

        <div>
          <p class="fc-alert__title">
            Your account didn't load
          </p>

          <p>{{ loadError }}</p>
        </div>
      </div>

      <div>
        <button
          type="button"
          class="fc-btn"
          @click="loadCustomer"
        >
          <RotateCw :size="16" aria-hidden="true" />
          Try again
        </button>
      </div>
    </div>

    <template v-else-if="customer">

      <!-- Logout error -->
      <div
        v-if="logoutError"
        class="fc-alert fc-alert--error"
        role="alert"
      >
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ logoutError }}</p>
      </div>

      <!-- Dashboard Hero -->
      <section
        id="home"
        class="db-hero"
        tabindex="-1"
        aria-labelledby="home-title"
      >
        <div>
          <h1 id="home-title">
            {{ greeting }}
            <template v-if="customer.firstName">
              , {{ customer.firstName }}
            </template>
          </h1>

          <p v-if="!enquiriesLoading && !enquiryError">
            {{ heroSummary }}
          </p>
        </div>

        <button
          type="button"
          class="fc-btn db-hero__cta"
          @click="startEnquiry"
        >
          + New enquiry
        </button>
      </section>

      <!-- Needs Attention -->
      <section
        v-if="attentionEnquiries.length"
        aria-labelledby="attention-title"
      >
        <div class="db-label">
          <h2 id="attention-title" class="fc-h2">
            Needs your attention
          </h2>

          <span class="db-count">
            {{ attentionEnquiries.length }}
          </span>
        </div>

        <div class="db-todo">
          <article
            v-for="item in attentionEnquiries"
            :key="item.id"
            class="db-task"
          >
            <span class="db-task__icon">
              <TriangleAlert
                :size="20"
                aria-hidden="true"
              />
            </span>

            <div>
              <h3>{{ getStageLabel(item) }}</h3>

              <p>
                {{ item.loan_type }},
                {{ formatLoanAmount(item.amount) }}.
                Our team needs details or documents and
                will contact you directly.
              </p>

              <button
                type="button"
                class="db-task__button"
                @click="viewEnquiry(item.id)"
              >
                View details
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- Main Dashboard Columns -->
      <div class="db-cols">

        <!-- My Enquiries -->
        <section
          class="db-enquiries"
          aria-label="My enquiries"
        >
          <div
            v-if="enquiriesLoading"
            class="db-card db-status"
            role="status"
          >
            <LoaderCircle
              class="fc-spin"
              :size="18"
              aria-hidden="true"
            />

            Loading your enquiries…
          </div>

          <div
            v-else-if="enquiryError"
            class="db-card fc-stack-s"
            role="alert"
          >
            <div class="fc-alert fc-alert--error">
              <CircleAlert
                :size="18"
                aria-hidden="true"
              />

              <div>
                <p class="fc-alert__title">
                  My enquiries could not load
                </p>

                <p>{{ enquiryError }}</p>
              </div>
            </div>

            <div>
              <button
                type="button"
                class="fc-btn fc-btn--secondary"
                @click="loadCustomer"
              >
                Try again
              </button>
            </div>
          </div>

          <!-- Empty State -->
          <div
            v-else-if="!enquiries.length"
            class="db-card db-empty"
          >
            <h2>Start your first loan enquiry</h2>

            <ol class="db-how">
              <li>
                <em aria-hidden="true">1</em>
                <b>Tell us what you need</b>
                Loan type, amount and city.
              </li>

              <li>
                <em aria-hidden="true">2</em>
                <b>We review it</b>
                Our team checks your details.
              </li>

              <li>
                <em aria-hidden="true">3</em>
                <b>Follow every step</b>
                See the stage of your enquiry here.
              </li>
            </ol>

            <button
              type="button"
              class="fc-btn"
              @click="startEnquiry"
            >
              + New enquiry
            </button>
          </div>

          <!-- Enquiry List -->
          <template v-else>
            <div class="db-enquiries__head">
              <h2 class="fc-h2">
                My enquiries
              </h2>

              <div
                class="db-filter"
                role="group"
                aria-label="Filter enquiries"
              >
                <button
                  v-for="group in ENQUIRY_GROUPS"
                  :key="group.key"
                  type="button"
                  :class="{
                    'is-on': activeGroup === group.key
                  }"
                  :aria-pressed="activeGroup === group.key"
                  @click="activeGroup = group.key"
                >
                  {{ group.label }}
                  {{ groups[group.key].length }}
                </button>
              </div>
            </div>

            <EnquiryCard
              v-for="item in visibleEnquiries"
              :key="item.id"
              :enquiry="item"
              @open="viewEnquiry"
            />

            <p
              v-if="!visibleEnquiries.length"
              class="db-card db-status"
            >
              No enquiries here yet.
            </p>
          </template>
        </section>

        <!-- Right Sidebar -->
        <div class="db-side">

          <!-- EMI Calculator -->
          <section
            id="calculator"
            class="db-card"
            tabindex="-1"
            aria-labelledby="calculator-title"
          >
            <h2 id="calculator-title" class="fc-h2">
              Plan your EMI
            </h2>

            <!-- Fixed Loan Type -->
            <div class="db-field">
              <label for="calc-type">
                Loan type
              </label>

              <input
                id="calc-type"
                class="fc-input"
                value="Home Loan"
                readonly
              />
            </div>

            <!-- Loan Purpose -->
            <div class="db-field">
              <label for="calc-purpose">
                Loan purpose
              </label>

              <select
                id="calc-purpose"
                v-model="selectedPurpose"
                class="fc-input"
              >
                <option
                  v-for="purpose in calculatorPurposes"
                  :key="purpose"
                  :value="purpose"
                >
                  {{ purpose }}
                </option>
              </select>
            </div>

            <!-- Normal Loan Amount -->
            <div
              v-if="![
                'Balance Transfer',
                'Balance Transfer + Top-up',
                'Home Loan Top-up'
              ].includes(selectedPurpose)"
              class="db-field"
            >
              <div class="db-field__top">
                <label for="calc-amount">
                  Loan amount (₹)
                  <b>
                    {{ formatLoanAmount(calc.amount) }}
                  </b>
                </label>

                <input
                  id="calc-amount"
                  v-model.number="calc.amount"
                  class="db-exact"
                  type="number"
                  min="0"
                  max="10000000"
                  step="10000"
                />
              </div>

              <input
                v-model.number="calc.amount"
                class="db-range"
                type="range"
                aria-label="Loan amount slider"
                min="0"
                max="10000000"
                step="10000"
              />
            </div>

            <!-- Outstanding Balance -->
            <div
              v-if="[
                'Balance Transfer',
                'Balance Transfer + Top-up'
              ].includes(selectedPurpose)"
              class="db-field"
            >
              <div class="db-field__top">
                <label for="calc-outstanding">
                  Outstanding balance (₹)
                  <b>
                    {{ formatLoanAmount(calc.outstandingBalance) }}
                  </b>
                </label>

                <input
                  id="calc-outstanding"
                  v-model.number="calc.outstandingBalance"
                  class="db-exact"
                  type="number"
                  min="0"
                  max="10000000"
                  step="10000"
                />
              </div>

              <input
                v-model.number="calc.outstandingBalance"
                class="db-range"
                type="range"
                aria-label="Outstanding balance slider"
                min="0"
                max="10000000"
                step="10000"
              />
            </div>

            <!-- Top-up Amount -->
            <div
              v-if="[
                'Balance Transfer + Top-up',
                'Home Loan Top-up'
              ].includes(selectedPurpose)"
              class="db-field"
            >
              <div class="db-field__top">
                <label for="calc-topup">
                  Top-up amount (₹)
                  <b>
                    {{ formatLoanAmount(calc.topUpAmount) }}
                  </b>
                </label>

                <input
                  id="calc-topup"
                  v-model.number="calc.topUpAmount"
                  class="db-exact"
                  type="number"
                  min="0"
                  max="10000000"
                  step="10000"
                />
              </div>

              <input
                v-model.number="calc.topUpAmount"
                class="db-range"
                type="range"
                aria-label="Top-up amount slider"
                min="0"
                max="10000000"
                step="10000"
              />
            </div>

            <!-- Calculated Principal -->
            <div class="db-fine">
              Calculated loan amount:
              <strong>
                {{ formatLoanAmount(calculatedPrincipal) }}
              </strong>
            </div>

            <!-- Interest Rate -->
            <div class="db-field">
              <div class="db-field__top">
                <label for="calc-rate">
                  Interest rate (%)
                </label>

                <input
                  id="calc-rate"
                  v-model.number="calc.rate"
                  class="db-exact db-exact--short"
                  type="number"
                  min="0"
                  max="24"
                  step="0.1"
                />
              </div>

              <input
                v-model.number="calc.rate"
                class="db-range"
                type="range"
                aria-label="Interest rate slider"
                min="0"
                max="24"
                step="0.1"
              />
            </div>

            <!-- Tenure -->
            <div class="db-field">
              <div class="db-field__top">
                <label for="calc-years">
                  Tenure (years)
                </label>

                <input
                  id="calc-years"
                  v-model.number="calc.years"
                  class="db-exact db-exact--short"
                  type="number"
                  min="1"
                  max="30"
                  step="1"
                />
              </div>

              <input
                v-model.number="calc.years"
                class="db-range"
                type="range"
                aria-label="Tenure slider"
                min="1"
                max="30"
                step="1"
              />
            </div>

            <!-- EMI Results -->
            <div
              class="db-result"
              aria-live="polite"
            >
              <span>Monthly payment</span>

              <strong>
                {{ formatRupees(shownEmi) }}
              </strong>

              <span>
                for {{ emi.months }} months
              </span>

              <span>
                Total interest
                {{ formatRupees(emi.interest) }}
              </span>

              <span>
                Total repayment
                {{ formatRupees(emi.total) }}
              </span>
            </div>

            <button
              type="button"
              class="fc-btn fc-btn--block db-calc__start"
              @click="startEnquiryWithEstimate"
            >
              Start an enquiry with these values
            </button>

            <p class="db-fine">
              An estimate only. Your lending partner sets
              the final rate and tenure after an eligibility
              check.
            </p>
          </section>

          <!-- Customer Profile -->
          <section
            id="profile"
            class="db-card"
            tabindex="-1"
            aria-labelledby="profile-title"
          >
            <h2 id="profile-title" class="fc-h2">
              Your details
            </h2>

            <dl class="db-details">
              <div>
                <dt>Full name</dt>
                <dd>{{ fullName }}</dd>
              </div>

              <div>
                <dt>Email</dt>
                <dd>{{ customer.email }}</dd>
              </div>

              <div>
                <dt>Mobile</dt>
                <dd>
                  {{ customer.mobile || 'Not provided' }}
                </dd>
              </div>

              <div>
                <dt>Password</dt>

                <dd>
                  <button
                    type="button"
                    class="fc-link"
                    :disabled="resetSending"
                    @click="handleChangePassword"
                  >
                    {{
                      resetSending
                        ? 'Sending code…'
                        : 'Change password'
                    }}
                  </button>
                </dd>
              </div>
            </dl>

            <div
              v-if="resetRequestError"
              class="fc-alert fc-alert--error"
              role="alert"
            >
              <CircleAlert
                :size="18"
                aria-hidden="true"
              />

              <p>{{ resetRequestError }}</p>
            </div>

            <p class="db-fine">
              To change your name, email or mobile number,
              contact FinConnect support.
            </p>
          </section>

          <!-- Help -->
          <div class="db-help">
            <b>Need help?</b>

            <p>
              Verification, passwords and locked accounts.
            </p>

            <RouterLink
              to="/help"
              class="fc-link"
            >
              Open the help centre →
            </RouterLink>
          </div>

        </div>
      </div>
    </template>
  </CustomerShell>
</template>
<style scoped>
/* ---------- Sections ---------- */

#home,
#calculator,
#profile {
  scroll-margin-top: 92px;
}

#home:focus {
  outline: none;
}

.db-side .db-card:focus {
  outline: 2px solid var(--fc-blue);
  outline-offset: 2px;
}

.db-filter button:focus-visible,
.db-task__button:focus-visible {
  outline: 2px solid var(--fc-blue);
  outline-offset: 2px;
}

/* ---------- Greeting ---------- */

.db-hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 30px 32px;
  border-radius: 22px;
  color: #FFFFFF;
  background: radial-gradient(
    120% 160% at 100% 0%,
    var(--fc-blue) 0%,
    var(--fc-navy-2) 45%,
    var(--fc-navy) 100%
  );
}

.db-hero h1 {
  font-family: var(--fc-display);
  font-size: 30px;
  font-weight: 600;
  line-height: 1.2;
}

.db-hero p {
  margin-top: 8px;
  color: #C9D5F2;
  font-size: 15px;
}

.db-hero .db-hero__cta {
  border-color: var(--fc-gold-light);
  border-radius: 12px;
  color: var(--fc-navy);
  background: var(--fc-gold-light);
  font-weight: 700;
}

.db-hero .db-hero__cta:hover {
  border-color: var(--fc-gold);
  color: var(--fc-navy);
  background: var(--fc-gold);
}

.db-hero .db-hero__cta:focus-visible {
  outline-color: var(--fc-gold-light);
}

/* ---------- Needs attention ---------- */

.db-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.db-count {
  padding: 2px 9px;
  border-radius: 999px;
  color: var(--fc-amber-ink);
  background: var(--fc-amber-soft);
  font-size: 12px;
  font-weight: 700;
}

.db-todo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.db-todo > :only-child {
  grid-column: 1 / -1;
}

.db-task {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 18px;
  border: 1px solid #FCD98A;
  border-radius: 16px;
  background: #FFFBEB;
}

.db-task__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  color: var(--fc-amber-ink);
  background: var(--fc-amber-soft);
}

.db-task h3 {
  font-family: var(--fc-display);
  font-size: 16px;
  font-weight: 600;
}

.db-task p {
  margin-top: 4px;
  color: var(--fc-amber-ink);
  font-size: 13px;
  line-height: 1.5;
}

.db-task__button {
  min-height: 40px;
  margin-top: 12px;
  padding: 0 16px;
  border: 0;
  border-radius: 9px;
  color: #FFFFFF;
  background: var(--fc-amber-ink);
  font-size: 13px;
  font-weight: 600;
}

/* ---------- Columns ---------- */

.db-cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  align-items: start;
  gap: 22px;
}

.db-enquiries,
.db-side {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.db-enquiries {
  gap: 14px;
}

.db-side {
  gap: 16px;
}

.db-enquiries__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.db-filter {
  display: flex;
  padding: 3px;
  border-radius: 11px;
  background: #E9EBF0;
}

.db-filter button {
  min-height: 36px;
  padding: 0 13px;
  border: 0;
  border-radius: 9px;
  color: var(--fc-muted);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
}

.db-filter button.is-on {
  color: var(--fc-ink);
  background: var(--fc-surface);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.db-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--fc-muted);
  font-size: 14px;
}

/* ---------- New customer ---------- */

.db-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 34px 24px;
  text-align: center;
}

.db-empty h2 {
  font-family: var(--fc-display);
  font-size: 22px;
  font-weight: 600;
}

.db-how {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.db-how li {
  padding: 18px;
  border-radius: 14px;
  color: var(--fc-ink-2);
  background: var(--fc-page);
  font-size: 13px;
  line-height: 1.5;
}

.db-how b {
  display: block;
  color: var(--fc-ink);
}

.db-how em {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin: 0 auto 10px;
  border-radius: 50%;
  color: #FFFFFF;
  background: var(--fc-blue);
  font-style: normal;
  font-weight: 700;
}

/* ---------- Calculator ---------- */

.db-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
  color: var(--fc-muted);
  font-size: 13px;
}

.db-field__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.db-field__top b {
  display: block;
  color: var(--fc-ink);
  font-size: 14px;
}

.db-exact {
  width: 130px;
  min-height: 36px;
  padding: 4px 10px;
  border: 1px solid var(--fc-field-line);
  border-radius: 8px;
  color: var(--fc-ink);
  font-size: 16px;
  text-align: right;
}

.db-exact--short {
  width: 86px;
}

.db-range {
  width: 100%;
  height: 24px;
  margin: 0;
  accent-color: var(--fc-blue);
  cursor: pointer;
}

.db-result {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 16px;
  padding: 16px;
  border-radius: 14px;
  color: #C9D5F2;
  background: var(--fc-navy);
  font-size: 12px;
}

.db-result strong {
  color: var(--fc-gold-light);
  font-family: var(--fc-display);
  font-size: 30px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.db-calc__start {
  margin-top: 12px;
  padding: 0 12px;
  font-size: 14px;
  white-space: normal;
}

.db-fine {
  margin-top: 10px;
  color: var(--fc-muted);
  font-size: 12px;
  line-height: 1.5;
}

/* ---------- Details and help ---------- */

.db-details {
  margin: 8px 0 0;
}

.db-details div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px solid var(--fc-line-soft);
  font-size: 13px;
}

.db-details dt {
  color: var(--fc-muted);
}

.db-details dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-weight: 600;
  text-align: right;
}

.db-side .fc-alert {
  margin-top: 12px;
}

/* ---------- Loading skeleton ---------- */

.db-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.db-skeleton div {
  border-radius: 18px;
  background: linear-gradient(
    90deg,
    #E9ECF1 0%,
    #F3F5F8 50%,
    #E9ECF1 100%
  );
  background-size: 200% 100%;
  animation: db-shimmer 1.2s linear infinite;
}

.db-skeleton__hero {
  height: 130px;
}

.db-skeleton__block {
  height: 320px;
}

@keyframes db-shimmer {
  to {
    background-position: -200% 0;
  }
}

/* ---------- Responsive ---------- */

@media (max-width: 960px) {
  .db-cols {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .db-hero {
    padding: 22px 20px;
    border-radius: 18px;
  }

  .db-hero h1 {
    font-size: 24px;
  }

  .db-hero__cta {
    width: 100%;
  }

  .db-todo {
    grid-template-columns: none;
    grid-auto-columns: 86%;
    grid-auto-flow: column;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
  }

  .db-todo:has(> :only-child) {
    grid-auto-columns: 100%;
  }

  .db-task {
    scroll-snap-align: start;
  }

  .db-filter {
    width: 100%;
  }

  .db-filter button {
    flex: 1;
    padding: 0 4px;
  }

  .db-how {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .db-skeleton div {
    animation: none;
  }
}
</style>