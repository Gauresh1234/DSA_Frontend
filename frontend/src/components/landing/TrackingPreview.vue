<script setup>
import { computed, ref } from 'vue'
import { getNextStepText, getStepState } from '@/services/dashboardSummary'
import { ENQUIRY_TRACKER_STAGES } from '@/services/enquiryStages'

/* Same stages and wording as the customer dashboard, with an example enquiry. */
const stage = ref('with_lender')
const nextStep = computed(() => getNextStepText({ stage: stage.value }))
</script>

<template>
  <section id="tracking" aria-labelledby="tracking-title">
    <h2 id="tracking-title">Always know where your loan is</h2>
    <p class="lp-lead">Select a stage to see what your dashboard would tell you.</p>

    <div class="tp-card">
      <p class="tp-example"><strong>Home Loan, ₹45 lakh</strong> <span>Example enquiry</span></p>
      <ol>
        <li v-for="(step, index) in ENQUIRY_TRACKER_STAGES" :key="step.key" :class="[getStepState(stage, index), { 'is-selected': step.key === stage }]">
          <button type="button" :aria-pressed="step.key === stage" @click="stage = step.key">
            <i aria-hidden="true">{{ getStepState(stage, index) === 'done' ? '✓' : '' }}</i>
            {{ step.label }}
          </button>
        </li>
      </ol>
      <p class="tp-next" aria-live="polite">{{ nextStep }}</p>
    </div>
  </section>
</template>

<style scoped>
.tp-card {
  margin-top: 36px;
  padding: 32px 36px 36px;
  border-radius: 24px;
  background: var(--fc-surface);
}

.tp-example {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 12px;
}

.tp-example strong {
  color: var(--fc-navy);
  font-family: var(--fc-display);
  font-size: 20px;
  font-weight: 600;
}

.tp-example span {
  color: var(--fc-muted);
  font-size: 14px;
}

.tp-card ol {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin: 28px 0 0;
  padding: 0;
  list-style: none;
}

.tp-card li {
  position: relative;
}

/* Line back to the previous stage. */
.tp-card li + li::before {
  position: absolute;
  top: 20px;
  left: -50%;
  width: 100%;
  height: 4px;
  background: var(--fc-blue-line);
  content: '';
}

.tp-card button {
  position: relative;
  z-index: 1; /* circles sit on top of the connecting lines */
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 6px 4px 8px;
  border: 0;
  border-radius: 12px;
  color: var(--fc-muted);
  background: none;
  font-size: 15px;
  font-weight: 500;
}

.tp-card button:hover {
  color: var(--fc-ink);
}

.tp-card button:focus-visible {
  outline: 2px solid var(--fc-blue);
}

.tp-card i {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 3px solid var(--fc-blue-line);
  border-radius: 50%;
  color: #FFFFFF;
  background: var(--fc-surface);
  font-style: normal;
  font-size: 15px;
  font-weight: 700;
}

.tp-card .done::before,
.tp-card .current::before {
  background: var(--fc-green);
}

.tp-card .done i {
  border-color: var(--fc-green);
  background: var(--fc-green);
}

.tp-card .current i {
  border: 9px solid var(--fc-blue);
}

.tp-card .is-selected button {
  color: var(--fc-ink);
  font-weight: 700;
}

.tp-next {
  margin-top: 26px;
  padding: 18px 22px;
  border-radius: 12px;
  background: var(--fc-blue-soft);
  font-size: 17px;
}

@media (max-width: 860px) {
  .tp-card {
    margin-top: 24px;
    padding: 24px 18px;
    border-radius: 20px;
  }

  .tp-card ol {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 16px;
  }

  .tp-card li + li::before {
    top: -50%;
    left: 18px;
    width: 4px;
    height: 100%;
  }

  .tp-card button {
    flex-direction: row;
    gap: 14px;
    min-height: 52px;
  }

  .tp-next {
    margin-top: 16px;
  }
}
</style>
