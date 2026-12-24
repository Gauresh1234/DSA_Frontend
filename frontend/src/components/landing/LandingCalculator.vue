<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import EstimateSlider from './EstimateSlider.vue'
import {
  ESTIMATE_LIMITS as LIMITS,
  buildEnquiryQuery,
  calculateEmi,
  estimateEligibility,
  formatApproxAmount,
  formatRupees,
} from '@/services/loanEstimate'

const TABS = [
  { key: 'eligibility', label: 'How much can I borrow?' },
  { key: 'emi', label: 'What will my EMI be?' },
]

const tab = ref('eligibility')
const tabButtons = ref([])
const form = reactive({ income: 100000, existingEmi: 10000, amount: 4500000, rate: 8.75, years: 20 })

const eligibility = computed(() => estimateEligibility(form))
const emi = computed(() => calculateEmi(form))

const enquiryLink = computed(() => ({
  path: '/enquiries/new',
  query: buildEnquiryQuery({
    amount: tab.value === 'eligibility' ? eligibility.value.amount : form.amount,
    years: form.years,
  }),
}))

/*
 * The bar above the figures. Eligibility: how much of the income goes to the
 * new and the existing EMIs. EMI: how much of the repayment is interest.
 */
const bar = computed(() => {
  const share = (part, whole) => (whole > 0 ? Math.min(1, Math.max(0, part / whole)) * 100 : 0)
  if (tab.value === 'emi') return [share(emi.value.interest, emi.value.total)]
  const existing = share(form.existingEmi, form.income)
  return [Math.min(share(eligibility.value.emiRoom, form.income), 100 - existing), existing]
})

/* Arrow keys move between the two tabs. */
async function moveTab() {
  const next = TABS.findIndex(item => item.key !== tab.value)
  tab.value = TABS[next].key
  await nextTick()
  tabButtons.value[next]?.focus()
}
</script>

<template>
  <section id="calculator" aria-labelledby="calculator-title">
    <h2 id="calculator-title">See what you could borrow</h2>
    <p class="lp-lead">Drag the sliders or type your own numbers. This does not affect your credit score.</p>

    <div class="lc">
      <div class="lc-inputs">
        <div class="lc-tabs" role="tablist" aria-label="Choose a calculation">
          <button
            v-for="item in TABS"
            :id="`lc-tab-${item.key}`"
            :key="item.key"
            ref="tabButtons"
            type="button"
            role="tab"
            aria-controls="lc-panel"
            :aria-selected="tab === item.key"
            :tabindex="tab === item.key ? 0 : -1"
            @click="tab = item.key"
            @keydown.left.prevent="moveTab"
            @keydown.right.prevent="moveTab"
          >
            {{ item.label }}
          </button>
        </div>

        <div id="lc-panel" role="tabpanel" :aria-labelledby="`lc-tab-${tab}`">
          <template v-if="tab === 'eligibility'">
            <EstimateSlider v-model="form.income" label="Monthly take-home income" prefix="₹" :limits="LIMITS.income" />
            <EstimateSlider v-model="form.existingEmi" label="EMIs you already pay" prefix="₹" :limits="LIMITS.existingEmi" />
          </template>
          <EstimateSlider v-else v-model="form.amount" label="Loan amount" prefix="₹" :limits="LIMITS.amount" />
          <EstimateSlider v-model="form.rate" label="Interest rate" suffix="%" :limits="LIMITS.rate" />
          <EstimateSlider v-model="form.years" label="Tenure" suffix="years" :limits="LIMITS.years" />
        </div>
      </div>

      <div class="lc-result" :class="`lc-result--${tab}`">
        <template v-if="tab === 'eligibility'">
          <div aria-live="polite">
            <p>{{ eligibility.amount ? 'You could borrow about' : 'Your current EMIs already use half your income' }}</p>
            <strong>{{ formatApproxAmount(eligibility.amount) }}</strong>
          </div>
          <div class="lc-bar" aria-hidden="true"><i v-for="(width, index) in bar" :key="index" :style="{ width: `${width}%` }"></i></div>
          <dl>
            <div><dt>New EMI you can manage</dt><dd>{{ formatRupees(eligibility.emiRoom) }}</dd></div>
            <div><dt>EMIs you already pay</dt><dd>{{ formatRupees(form.existingEmi) }}</dd></div>
          </dl>
        </template>
        <template v-else>
          <div aria-live="polite">
            <p>Your monthly EMI</p>
            <strong>{{ formatRupees(emi.monthly) }}</strong>
          </div>
          <div class="lc-bar" aria-hidden="true"><i v-for="(width, index) in bar" :key="index" :style="{ width: `${width}%` }"></i></div>
          <dl>
            <div><dt>Total interest</dt><dd>{{ formatRupees(emi.interest) }}</dd></div>
            <div><dt>Total repayment</dt><dd>{{ formatRupees(emi.total) }}</dd></div>
          </dl>
        </template>

        <RouterLink class="fc-btn fc-btn--block lc-start" :to="enquiryLink">
          {{ enquiryLink.query.amount ? 'Start an enquiry with this amount' : 'Start an enquiry' }}
        </RouterLink>
        <p class="lc-fine">
          {{ tab === 'eligibility' ? 'An estimate based on half your income going to EMIs.' : 'An estimate at a fixed rate for the whole tenure.' }}
          Your lending partner sets the final amount and rate.
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lc {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  margin-top: 36px;
  overflow: hidden;
  border-radius: 24px;
  background: var(--fc-surface);
}

.lc-inputs {
  min-width: 0;
  padding: 30px 36px 36px;
}

.lc-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 13px;
  background: #E9EBF0;
}

.lc-tabs button {
  flex: 1;
  min-height: 46px;
  padding: 4px 10px;
  border: 0;
  border-radius: 10px;
  color: var(--fc-muted);
  background: none;
  font-size: 15px;
  font-weight: 600;
}

.lc-tabs button[aria-selected='true'] {
  color: var(--fc-ink);
  background: var(--fc-surface);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.14);
}

.lc-tabs button:focus-visible {
  outline: 2px solid var(--fc-blue);
  outline-offset: 1px;
}

.lc-result {
  display: flex;
  flex-direction: column;
  min-height: 460px;
  padding: 40px 36px;
  --lc-first: var(--fc-gold-light);
  --lc-second: #7EA2F5;
  color: #C9D5F2;
  background: var(--fc-navy);
}

.lc-result strong {
  display: block;
  margin: 10px 0 6px;
  color: var(--fc-gold-light);
  font-family: var(--fc-display);
  font-size: clamp(40px, 4.8vw, 64px);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.03em;
  line-height: 1;
}

.lc-bar {
  display: flex;
  gap: 2px;
  height: 14px;
  margin-top: 26px;
  overflow: hidden;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.16);
}

.lc-bar i {
  background: var(--lc-first);
}

.lc-bar i + i {
  background: var(--lc-second);
}

/* The whole bar is the repayment. */
.lc-result--emi .lc-bar {
  background: var(--lc-second);
}

.lc-result dl {
  margin: 14px 0 28px;
}

/* Each figure carries the colour of its part of the bar. */
.lc-result dt::before {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 10px;
  border-radius: 4px;
  background: var(--lc-first);
  content: '';
}

.lc-result dl > div + div dt::before {
  background: var(--lc-second);
}

.lc-result dl > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
}

.lc-result dd {
  margin: 0;
  color: #FFFFFF;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.lc-result .lc-start {
  min-height: 48px;
  margin-top: auto;
  border-color: var(--fc-gold-light);
  border-radius: 12px;
  color: var(--fc-navy);
  background: var(--fc-gold-light);
}

.lc-result .lc-start:hover {
  border-color: var(--fc-gold);
  color: var(--fc-navy);
  background: var(--fc-gold);
}

.lc-result .lc-start:focus-visible {
  outline-color: var(--fc-gold-light);
}

.lc-fine {
  margin-top: 14px;
  color: #A9B9DE;
  font-size: 13px;
  line-height: 1.5;
}

@media (max-width: 860px) {
  .lc {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 24px;
    border-radius: 20px;
  }

  .lc-inputs,
  .lc-result {
    padding: 24px 20px;
  }

  .lc-result {
    min-height: 0;
  }

  .lc-tabs button {
    font-size: 14px;
  }
}
</style>
