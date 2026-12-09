<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import {
  AtSign,
  BadgeCheck,
  Calculator,
  CircleAlert,
  CircleHelp,
  FileText,
  Fingerprint,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Mail,
  Phone,
  RotateCw,
  ShieldCheck,
  UserRound,
} from '@lucide/vue'

import FinConnectLogo from '@/components/auth/FinConnectLogo.vue'
import { loanProducts } from '@/data/loanProducts'
import { getCurrentCustomer, logoutCustomer } from '@/services/api'

const router = useRouter()

const NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'applications', label: 'My applications', icon: FileText },
  { id: 'calculator', label: 'EMI calculator', icon: Calculator },
  { id: 'profile', label: 'Profile and security', icon: ShieldCheck },
]

const activeSection = ref('overview')

const customer = ref(null)
const loading = ref(true)
const loadError = ref('')
const loggingOut = ref(false)
const logoutError = ref('')

let observer = null

/* ------------------------------------------------------------------
 * Customer profile (real data from /auth/me)
 * ------------------------------------------------------------------ */

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
})

const today = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date())

const fullName = computed(() =>
  customer.value ? `${customer.value.firstName} ${customer.value.lastName}`.trim() : ''
)

const initials = computed(() => {
  if (!customer.value) return ''
  const first = customer.value.firstName?.[0] ?? ''
  const last = customer.value.lastName?.[0] ?? ''
  return (first + last).toUpperCase() || '?'
})

const isActive = computed(() => customer.value?.status === 'active')

const statusLabel = computed(() => {
  const status = customer.value?.status
  if (!status) return 'Unknown'
  return status.charAt(0).toUpperCase() + status.slice(1)
})

async function loadCustomer() {
  loading.value = true
  loadError.value = ''

  try {
    const response = await getCurrentCustomer()

    if (!response.success || !response.customer) {
      router.replace({ name: 'Login' })
      return
    }

    customer.value = response.customer
  } catch (error) {
    if (error.response?.status === 401) {
      router.replace({ name: 'Login' })
      return
    }

    loadError.value = !error.response
      ? 'We could not reach FinConnect. Check your connection and try again.'
      : error.response.data?.message || 'Unable to load your account right now.'
  } finally {
    loading.value = false
  }

  if (customer.value) {
    await nextTick()
    observeSections()
  }
}

async function handleLogout() {
  if (loggingOut.value) return

  loggingOut.value = true
  logoutError.value = ''

  try {
    await logoutCustomer()
    router.replace({ name: 'Login' })
  } catch (error) {
    if (error.response?.status === 401) {
      // Session already gone: treat as logged out.
      router.replace({ name: 'Login' })
      return
    }

    logoutError.value = !error.response
      ? 'Could not reach FinConnect to log you out. Please try again.'
      : error.response.data?.message || 'Unable to log out. Please try again.'
  } finally {
    loggingOut.value = false
  }
}

/* ------------------------------------------------------------------
 * Section navigation
 * ------------------------------------------------------------------ */

function scrollToSection(id) {
  const target = document.getElementById(id)
  if (!target) return

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  activeSection.value = id
}

function observeSections() {
  observer?.disconnect()

  observer = new IntersectionObserver(
    entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)

      if (visible.length) activeSection.value = visible[0].target.id
    },
    { rootMargin: '0px 0px -60% 0px', threshold: 0 }
  )

  NAV.forEach(item => {
    const element = document.getElementById(item.id)
    if (element) observer.observe(element)
  })
}

/* ------------------------------------------------------------------
 * EMI calculator (illustrative maths only, no offers)
 * ------------------------------------------------------------------ */

const LIMITS = {
  amount: { min: 50000, max: 10000000, step: 10000 },
  rate: { min: 5, max: 24, step: 0.1 },
  years: { min: 1, max: 30, step: 1 },
}

const selectedProduct = ref(loanProducts[0].key)
const calc = reactive({ ...loanProducts[0].example })

const product = computed(() =>
  loanProducts.find(item => item.key === selectedProduct.value) ?? loanProducts[0]
)

function clamp(value, { min, max }) {
  return Math.min(max, Math.max(min, Number(value) || min))
}

function selectProduct(key) {
  const match = loanProducts.find(item => item.key === key)
  if (!match) return

  selectedProduct.value = key
  calc.amount = match.example.amount
  calc.rate = match.example.rate
  calc.years = match.example.years
}

const emi = computed(() => {
  const principal = clamp(calc.amount, LIMITS.amount)
  const months = clamp(calc.years, LIMITS.years) * 12
  const monthlyRate = clamp(calc.rate, LIMITS.rate) / 12 / 100

  const monthly = monthlyRate === 0
    ? principal / months
    : (principal * monthlyRate * (1 + monthlyRate) ** months) / ((1 + monthlyRate) ** months - 1)

  const total = monthly * months

  return {
    principal,
    months,
    monthly,
    total,
    interest: total - principal,
    principalShare: principal / total,
  }
})

const rupee = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function formatRupees(value) {
  return rupee.format(Math.round(value))
}


/* ------------------------------------------------------------------
 * Animated EMI figure: counts to the new value when inputs change.
 * ------------------------------------------------------------------ */

const shownEmi = ref(0)
let emiFrame = 0

watch(
  () => emi.value.monthly,
  target => {
    cancelAnimationFrame(emiFrame)

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const from = shownEmi.value

    if (reduceMotion || !from) {
      shownEmi.value = target
      return
    }

    const started = performance.now()
    const duration = 450

    const tick = now => {
      const progress = Math.min(1, (now - started) / duration)
      const eased = 1 - (1 - progress) ** 3
      shownEmi.value = from + (target - from) * eased
      if (progress < 1) emiFrame = requestAnimationFrame(tick)
    }

    emiFrame = requestAnimationFrame(tick)
  },
  { immediate: true }
)

const sectionTitle = computed(() => NAV.find(item => item.id === activeSection.value)?.label ?? 'Overview')

onMounted(loadCustomer)

onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(emiFrame)
})
</script>

<template>
  <div class="db">
    <!-- Sidebar -->
    <aside class="db-side">
      <RouterLink to="/dashboard" class="db-side__logo" aria-label="FinConnect home">
        <FinConnectLogo variant="light" :height="30" />
      </RouterLink>

      <nav class="db-nav" aria-label="Dashboard sections">
        <button
          v-for="item in NAV"
          :key="item.id"
          type="button"
          class="db-nav__item"
          :class="{ 'is-active': activeSection === item.id }"
          :aria-current="activeSection === item.id ? 'location' : undefined"
          :aria-label="item.label"
          :disabled="!customer"
          @click="scrollToSection(item.id)"
        >
          <component :is="item.icon" :size="18" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </button>
      </nav>

      <div class="db-side__help">
        <CircleHelp :size="18" aria-hidden="true" />
        <div>
          <strong>Need help?</strong>
          <p>Verification, passwords and locked accounts.</p>
          <RouterLink to="/help" class="fc-link">Open the help centre</RouterLink>
        </div>
      </div>
    </aside>

    <div class="db-main">
      <!-- Top bar -->
      <header class="db-top">
        <div class="db-top__title">
          <span class="db-top__section">{{ sectionTitle }}</span>
          <span class="db-top__date">{{ today }}</span>
        </div>

        <div v-if="customer" class="db-top__user">
          <span class="db-avatar" aria-hidden="true">{{ initials }}</span>
          <span class="db-top__name">
            <strong>{{ fullName }}</strong>
            <small>@{{ customer.username }}</small>
          </span>
          <button type="button" class="fc-btn fc-btn--secondary" :disabled="loggingOut" @click="handleLogout">
            <LoaderCircle v-if="loggingOut" class="fc-spin" :size="16" aria-hidden="true" />
            <LogOut v-else :size="16" aria-hidden="true" />
            <span class="db-hide-xs">{{ loggingOut ? 'Logging out…' : 'Log out' }}</span>
          </button>
        </div>
      </header>

      <main class="db-content">
        <!-- Loading -->
        <div v-if="loading" class="db-skeleton" role="status" aria-label="Loading your account">
          <div class="db-skeleton__hero"></div>
          <div class="db-skeleton__row">
            <div></div><div></div><div></div>
          </div>
        </div>

        <!-- Error -->
        <div v-else-if="loadError" class="db-card fc-stack-s" role="alert">
          <div class="fc-alert fc-alert--error">
            <CircleAlert :size="18" aria-hidden="true" />
            <div>
              <p class="fc-alert__title">Your account didn't load</p>
              <p>{{ loadError }}</p>
            </div>
          </div>
          <div>
            <button type="button" class="fc-btn" @click="loadCustomer">
              <RotateCw :size="16" aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>

        <template v-else-if="customer">
          <div v-if="logoutError" class="fc-alert fc-alert--error" role="alert">
            <CircleAlert :size="18" aria-hidden="true" />
            <p>{{ logoutError }}</p>
          </div>

          <!-- Overview -->
          <section id="overview" class="db-section" aria-labelledby="overview-title">
            <div class="db-hero">
              <div class="db-hero__main">
                <span class="db-hero__chip" :class="{ 'is-warn': !isActive }">
                  <BadgeCheck :size="14" aria-hidden="true" />
                  Account {{ statusLabel.toLowerCase() }}
                </span>
                <h1 id="overview-title" class="db-hero__title">{{ greeting }}, {{ customer.firstName }}</h1>
                <p class="db-hero__text">
                  Estimate the monthly payment for any loan type, then keep your details ready for when you apply.
                </p>
                <div class="fc-row-wrap">
                  <button type="button" class="fc-btn db-hero__primary" @click="scrollToSection('calculator')">
                    Estimate your EMI
                  </button>
                  <button type="button" class="fc-btn db-hero__ghost" @click="scrollToSection('profile')">
                    View your profile
                  </button>
                </div>
              </div>

              <button type="button" class="db-hero__estimate" @click="scrollToSection('calculator')">
                <span class="db-hero__estimate-label">
                  <component :is="product.icon" :size="16" aria-hidden="true" />
                  {{ product.name }} estimate
                </span>
                <span class="db-hero__estimate-value">{{ formatRupees(shownEmi) }}<small>/month</small></span>
                <span class="db-hero__estimate-meta">
                  {{ formatRupees(emi.principal) }} at {{ calc.rate }}% for {{ calc.years }} {{ calc.years === 1 ? 'year' : 'years' }}
                </span>
              </button>
            </div>

            <div v-if="!isActive" class="fc-card fc-card--warn fc-stack-xs">
              <span class="fc-strong">Needs your attention</span>
              <p class="fc-note" style="color: var(--fc-orange-ink)">
                Your account isn't active, so some services are unavailable. Contact FinConnect support to reactivate it.
              </p>
            </div>

            <div class="db-stats">
              <div class="db-stat">
                <span class="db-stat__icon" style="--c: var(--fc-green); --s: var(--fc-green-soft)"><BadgeCheck :size="20" aria-hidden="true" /></span>
                <div>
                  <span class="fc-note">Account status</span>
                  <p class="db-stat__value">{{ statusLabel }}</p>
                  <span class="fc-note">{{ isActive ? 'Every service is available' : 'Contact support for help' }}</span>
                </div>
              </div>
              <div class="db-stat">
                <span class="db-stat__icon" style="--c: var(--fc-blue); --s: var(--fc-blue-soft)"><FileText :size="20" aria-hidden="true" /></span>
                <div>
                  <span class="fc-note">Loan applications</span>
                  <p class="db-stat__value">0</p>
                  <span class="fc-note">Nothing in progress</span>
                </div>
              </div>
              <div class="db-stat">
                <span class="db-stat__icon" style="--c: var(--fc-amber-ink); --s: var(--fc-amber-soft)"><Fingerprint :size="20" aria-hidden="true" /></span>
                <div>
                  <span class="fc-note">Customer ID</span>
                  <p class="db-stat__value">{{ customer.id }}</p>
                  <span class="fc-note">Quote this when you contact us</span>
                </div>
              </div>
            </div>
          </section>

          <!-- Applications -->
          <section id="applications" class="db-section db-card" aria-labelledby="applications-title">
            <h2 id="applications-title" class="fc-h2">My applications</h2>
            <div class="db-empty">
              <span class="db-empty__icon"><FileText :size="24" aria-hidden="true" /></span>
              <strong>You haven't applied for a loan yet</strong>
              <p>Estimate your monthly payment first, so you know what fits your budget.</p>
              <button type="button" class="fc-btn fc-btn--secondary" @click="scrollToSection('calculator')">
                Open the EMI calculator
              </button>
            </div>
          </section>

          <!-- Calculator -->
          <section id="calculator" class="db-section db-card" aria-labelledby="calculator-title">
            <div>
              <h2 id="calculator-title" class="fc-h2">EMI calculator</h2>
              <p class="fc-note" style="margin-top: 4px">Choose a loan type to load typical values, then adjust them.</p>
            </div>

            <div class="db-products" role="radiogroup" aria-label="Loan type">
              <button
                v-for="item in loanProducts"
                :key="item.key"
                type="button"
                role="radio"
                class="fc-tile db-product"
                :class="{ 'is-on': selectedProduct === item.key }"
                :style="{ '--c': item.color, '--s': item.soft }"
                :aria-checked="selectedProduct === item.key"
                @click="selectProduct(item.key)"
              >
                <span class="db-product__icon"><component :is="item.icon" :size="18" aria-hidden="true" /></span>
                <b>{{ item.name }}</b>
                <span>{{ item.description }}</span>
              </button>
            </div>

            <div class="db-calc">
              <div class="db-calc__inputs">
                <div class="fc-field">
                  <div class="fc-split">
                    <label for="calc-amount" class="fc-label">Loan amount</label>
                    <span class="db-calc__readout">{{ formatRupees(emi.principal) }}</span>
                  </div>
                  <input
                    v-model.number="calc.amount"
                    class="db-range"
                    type="range"
                    aria-label="Loan amount slider"
                    :min="LIMITS.amount.min"
                    :max="LIMITS.amount.max"
                    :step="LIMITS.amount.step"
                  />
                  <input
                    id="calc-amount"
                    v-model.number="calc.amount"
                    class="fc-input"
                    type="number"
                    inputmode="numeric"
                    :min="LIMITS.amount.min"
                    :max="LIMITS.amount.max"
                    :step="LIMITS.amount.step"
                  />
                </div>

                <div class="fc-grid-2">
                  <div class="fc-field">
                    <div class="fc-split">
                      <label for="calc-rate" class="fc-label">Interest rate</label>
                      <span class="db-calc__readout">{{ calc.rate }}%</span>
                    </div>
                    <input
                      v-model.number="calc.rate"
                      class="db-range"
                      type="range"
                      aria-label="Interest rate slider"
                      :min="LIMITS.rate.min"
                      :max="LIMITS.rate.max"
                      :step="LIMITS.rate.step"
                    />
                    <input
                      id="calc-rate"
                      v-model.number="calc.rate"
                      class="fc-input"
                      type="number"
                      inputmode="decimal"
                      :min="LIMITS.rate.min"
                      :max="LIMITS.rate.max"
                      :step="LIMITS.rate.step"
                    />
                  </div>
                  <div class="fc-field">
                    <div class="fc-split">
                      <label for="calc-years" class="fc-label">Tenure</label>
                      <span class="db-calc__readout">{{ calc.years }} {{ calc.years === 1 ? 'year' : 'years' }}</span>
                    </div>
                    <input
                      v-model.number="calc.years"
                      class="db-range"
                      type="range"
                      aria-label="Tenure slider"
                      :min="LIMITS.years.min"
                      :max="LIMITS.years.max"
                      :step="LIMITS.years.step"
                    />
                    <input
                      id="calc-years"
                      v-model.number="calc.years"
                      class="fc-input"
                      type="number"
                      inputmode="numeric"
                      :min="LIMITS.years.min"
                      :max="LIMITS.years.max"
                      :step="LIMITS.years.step"
                    />
                  </div>
                </div>
              </div>

              <div class="db-result" aria-live="polite">
                <span class="db-result__label">Your monthly payment</span>
                <p class="db-result__value">{{ formatRupees(shownEmi) }}</p>
                <span class="db-result__meta">for {{ emi.months }} months</span>

                <div class="db-bar" aria-hidden="true">
                  <span :style="{ width: `${emi.principalShare * 100}%` }"></span>
                </div>

                <dl class="db-result__rows">
                  <div><dt><i class="db-key db-key--principal"></i>Principal</dt><dd>{{ formatRupees(emi.principal) }}</dd></div>
                  <div><dt><i class="db-key db-key--interest"></i>Total interest</dt><dd>{{ formatRupees(emi.interest) }}</dd></div>
                  <div class="is-total"><dt>Total you repay</dt><dd>{{ formatRupees(emi.total) }}</dd></div>
                </dl>
              </div>
            </div>

            <p class="fc-note">
              This is an estimate. Your lending partner sets the final rate and tenure after an eligibility check.
            </p>
          </section>

          <!-- Profile -->
          <section id="profile" class="db-section db-card" aria-labelledby="profile-title">
            <h2 id="profile-title" class="fc-h2">Profile and security</h2>
            <div class="fc-list">
              <div class="fc-row">
                <span class="db-row-label"><UserRound :size="16" aria-hidden="true" />Full name</span>
                <span class="fc-row__value">{{ fullName }}</span>
              </div>
              <div class="fc-row">
                <span class="db-row-label"><AtSign :size="16" aria-hidden="true" />Username</span>
                <span class="fc-row__value">@{{ customer.username }}</span>
              </div>
              <div class="fc-row">
                <span class="db-row-label"><Mail :size="16" aria-hidden="true" />Email</span>
                <span class="fc-row-wrap">
                  <span class="fc-row__value">{{ customer.email }}</span>
                  <span v-if="isActive" class="fc-chip fc-chip--ok">Verified</span>
                </span>
              </div>
              <div class="fc-row">
                <span class="db-row-label"><Phone :size="16" aria-hidden="true" />Mobile</span>
                <span class="fc-row__value">{{ customer.phoneNumber || 'Not provided' }}</span>
              </div>
              <div class="fc-row">
                <span class="db-row-label"><KeyRound :size="16" aria-hidden="true" />Password</span>
                <RouterLink to="/forgot-password" class="fc-link">Change password</RouterLink>
              </div>
            </div>
            <p class="fc-note">To change your name, email or mobile number, contact FinConnect support.</p>
          </section>
        </template>

        <footer class="db-foot">
          <span>&copy; {{ new Date().getFullYear() }} FinConnect</span>
          <nav aria-label="Legal and help">
            <RouterLink to="/terms">Terms</RouterLink>
            <RouterLink to="/privacy">Privacy</RouterLink>
            <RouterLink to="/help">Help</RouterLink>
          </nav>
        </footer>
      </main>
    </div>
  </div>
</template>

<style scoped>
.db {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  min-height: 100vh;
}

/* ---------- Sidebar ---------- */

.db-side {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 28px;
  height: 100vh;
  padding: 24px 16px;
  border-right: 1px solid var(--fc-line);
  background: var(--fc-surface);
}

.db-side__logo {
  display: flex;
  padding: 0 8px;
  border-radius: 6px;
}

.db-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.db-nav__item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  color: var(--fc-ink-2);
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.db-nav__item:hover:not(:disabled) {
  color: var(--fc-ink);
  background: var(--fc-page);
}

.db-nav__item.is-active {
  color: var(--fc-blue-deep);
  background: var(--fc-blue-soft);
  font-weight: 600;
}

.db-nav__item.is-active::before {
  content: "";
  position: absolute;
  top: 10px;
  bottom: 10px;
  left: -16px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--fc-blue);
}

.db-nav__item:disabled {
  cursor: default;
  opacity: 0.6;
}

.db-side__help {
  display: flex;
  gap: 10px;
  margin-top: auto;
  padding: 14px;
  border-radius: 12px;
  color: var(--fc-ink-2);
  background: var(--fc-page);
  font-size: 14px;
}

.db-side__help svg {
  flex: none;
  margin-top: 2px;
  color: var(--fc-blue);
}

.db-side__help p {
  margin: 4px 0;
  color: var(--fc-muted);
  font-size: 13px;
  line-height: 1.45;
}

.db-nav__item:focus-visible,
.db-side__logo:focus-visible,
.db-hero__estimate:focus-visible,
.db-foot a:focus-visible {
  outline: 2px solid var(--fc-blue);
  outline-offset: 2px;
}

/* ---------- Top bar ---------- */

.db-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.db-top {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px clamp(16px, 3vw, 36px);
  border-bottom: 1px solid var(--fc-line);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(8px);
}

.db-top__title {
  display: flex;
  flex-direction: column;
}

.db-top__section {
  font-family: var(--fc-display);
  font-size: 18px;
  font-weight: 600;
}

.db-top__date {
  color: var(--fc-muted);
  font-size: 13px;
}

.db-top__user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.db-top__name {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.db-top__name strong {
  font-size: 14px;
}

.db-top__name small {
  color: var(--fc-muted);
  font-size: 12px;
}

.db-avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: var(--fc-gold-light);
  background: var(--fc-navy);
  font-family: var(--fc-display);
  font-size: 15px;
  font-weight: 600;
}

/* ---------- Content ---------- */

.db-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 28px clamp(16px, 3vw, 36px) 40px;
}

.db-section {
  display: flex;
  flex-direction: column;
  gap: 20px;
  scroll-margin-top: 88px;
}

.db-card {
  padding: 28px;
  border: 1px solid var(--fc-line);
  border-radius: 16px;
  background: var(--fc-surface);
}

/* ---------- Hero ---------- */

.db-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(260px, 1fr);
  gap: 28px;
  align-items: center;
  padding: 32px;
  border-radius: 16px;
  color: #FFFFFF;
  background-color: var(--fc-navy);
  background-image: radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px);
  background-size: 22px 22px;
}

.db-hero__main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.db-hero__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  color: #BBF7D0;
  background: rgba(34, 197, 94, 0.16);
  font-size: 12px;
  font-weight: 600;
}

.db-hero__chip.is-warn {
  color: #FDE68A;
  background: rgba(245, 158, 11, 0.18);
}

.db-hero__title {
  margin: 0;
  font-family: var(--fc-display);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.015em;
}

.db-hero__text {
  max-width: 52ch;
  margin: 0 0 8px;
  color: rgba(255, 255, 255, 0.72);
  font-size: 15px;
  line-height: 1.6;
}

.db-hero__primary {
  border-color: var(--fc-gold);
  color: var(--fc-navy);
  background: var(--fc-gold);
}

.db-hero__primary:hover:not(:disabled) {
  border-color: var(--fc-gold-light);
  color: var(--fc-navy);
  background: var(--fc-gold-light);
}

.db-hero__ghost {
  border-color: rgba(255, 255, 255, 0.3);
  color: #FFFFFF;
  background: transparent;
}

.db-hero__ghost:hover:not(:disabled) {
  border-color: rgba(255, 255, 255, 0.5);
  background: rgba(255, 255, 255, 0.08);
}

.db-hero__primary:focus-visible,
.db-hero__ghost:focus-visible {
  outline-color: var(--fc-gold-light);
}

.db-hero__estimate {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 22px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 14px;
  color: #FFFFFF;
  background: rgba(255, 255, 255, 0.06);
  text-align: left;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.db-hero__estimate:hover {
  border-color: rgba(217, 163, 35, 0.6);
  background: rgba(255, 255, 255, 0.09);
}

.db-hero__estimate-label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: rgba(255, 255, 255, 0.72);
  font-size: 13px;
  font-weight: 600;
}

.db-hero__estimate-value {
  color: var(--fc-gold-light);
  font-family: var(--fc-display);
  font-size: clamp(30px, 3.4vw, 40px);
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.db-hero__estimate-value small {
  margin-left: 4px;
  color: rgba(255, 255, 255, 0.6);
  font-family: var(--fc-text);
  font-size: 14px;
  font-weight: 500;
}

.db-hero__estimate-meta {
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
}

/* ---------- Stats ---------- */

.db-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.db-stat {
  display: flex;
  gap: 14px;
  padding: 20px;
  border: 1px solid var(--fc-line);
  border-radius: 14px;
  background: var(--fc-surface);
}

.db-stat__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 10px;
  color: var(--c);
  background: var(--s);
}

.db-stat__value {
  margin: 2px 0;
  font-family: var(--fc-display);
  font-size: 22px;
  font-weight: 600;
}

/* ---------- Empty state ---------- */

.db-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 16px;
  border: 1px dashed var(--fc-field-line);
  border-radius: 12px;
  text-align: center;
}

.db-empty__icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 4px;
  border-radius: 50%;
  color: var(--fc-blue);
  background: var(--fc-blue-soft);
}

.db-empty p {
  max-width: 44ch;
  margin: 0 0 8px;
  color: var(--fc-muted);
  font-size: 14px;
}

/* ---------- Products ---------- */

.db-products {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 12px;
}

.db-product {
  gap: 6px;
}

.db-product__icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin-bottom: 4px;
  border-radius: 9px;
  color: var(--c);
  background: var(--s);
}

/* ---------- Calculator ---------- */

.db-calc {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(280px, 1fr);
  gap: 24px;
  align-items: stretch;
}

.db-calc__inputs {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.db-calc__readout {
  color: var(--fc-ink);
  font-family: var(--fc-display);
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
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
  gap: 4px;
  padding: 24px;
  border: 1px solid var(--fc-blue-line);
  border-radius: 14px;
  background: var(--fc-blue-tint);
}

.db-result__label {
  color: var(--fc-blue-deep);
  font-size: 13px;
  font-weight: 600;
}

.db-result__value {
  margin: 0;
  font-family: var(--fc-display);
  font-size: clamp(32px, 4vw, 42px);
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.db-result__meta {
  color: var(--fc-muted);
  font-size: 13px;
}

.db-bar {
  height: 10px;
  margin: 16px 0 8px;
  overflow: hidden;
  border-radius: 999px;
  background: #F59E0B;
}

.db-bar span {
  display: block;
  height: 100%;
  background: var(--fc-blue);
  transition: width 0.3s ease;
}

.db-result__rows {
  display: flex;
  flex-direction: column;
  margin: 0;
}

.db-result__rows div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--fc-blue-line);
  font-size: 14px;
}

.db-result__rows div:last-child {
  border-bottom: 0;
}

.db-result__rows dt {
  display: flex;
  align-items: center;
  color: var(--fc-ink-2);
}

.db-result__rows dd {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.db-result__rows .is-total dt,
.db-result__rows .is-total dd {
  color: var(--fc-ink);
  font-weight: 700;
}

.db-key {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 8px;
  border-radius: 2px;
}

.db-key--principal { background: var(--fc-blue); }
.db-key--interest { background: #F59E0B; }

.db-row-label {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--fc-muted);
}

/* ---------- Loading skeleton ---------- */

.db-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.db-skeleton__hero,
.db-skeleton__row div {
  border-radius: 16px;
  background: linear-gradient(90deg, #E9ECF1 0%, #F3F5F8 50%, #E9ECF1 100%);
  background-size: 200% 100%;
  animation: db-shimmer 1.2s linear infinite;
}

.db-skeleton__hero {
  height: 220px;
}

.db-skeleton__row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.db-skeleton__row div {
  height: 110px;
}

@keyframes db-shimmer {
  to { background-position: -200% 0; }
}

/* ---------- Footer ---------- */

.db-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
  color: var(--fc-muted);
  font-size: 13px;
}

.db-foot nav {
  display: flex;
  gap: 18px;
}

.db-foot a {
  color: var(--fc-muted);
}

.db-foot a:hover {
  color: var(--fc-blue);
}

/* ---------- Responsive ---------- */

@media (max-width: 1100px) {
  .db-hero,
  .db-calc {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 900px) {
  .db {
    grid-template-columns: minmax(0, 1fr);
  }

  .db-side {
    position: static;
    flex-direction: row;
    align-items: center;
    gap: 12px;
    height: auto;
    padding: 10px 12px;
    overflow-x: auto;
    border-right: 0;
    border-bottom: 1px solid var(--fc-line);
  }

  .db-nav {
    flex-direction: row;
  }

  .db-nav__item {
    white-space: nowrap;
  }

  .db-nav__item.is-active::before,
  .db-side__help {
    display: none;
  }

  .db-top__name {
    display: none;
  }
}

@media (max-width: 600px) {
  .db-side__logo,
  .db-nav__item span,
  .db-hide-xs,
  .db-top__date {
    display: none;
  }

  .db-nav {
    width: 100%;
    justify-content: space-between;
  }

  .db-hero,
  .db-card {
    padding: 20px;
  }

  .db-skeleton__row {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .db-nav__item,
  .db-hero__estimate,
  .db-bar span {
    transition: none;
  }

  .db-skeleton__hero,
  .db-skeleton__row div {
    animation: none;
  }
}
</style>
