<script setup>
import { computed } from 'vue'
import { getLoanTypeVisual } from '@/components/dashboard/loanTypeVisuals'
import StageTracker from '@/components/dashboard/StageTracker.vue'
import { formatLoanAmount, formatTenure, getNextStepText } from '@/services/dashboardSummary'
import {
  getStageBadgeVariant,
  getStageLabel,
  getStageTrackerIndex,
} from '@/services/enquiryStages'

const props = defineProps({
  enquiry: { type: Object, required: true },
})

const emit = defineEmits(['open'])

const visual = computed(() => getLoanTypeVisual(props.enquiry.loan_type))
const stageIndex = computed(() => getStageTrackerIndex(props.enquiry.stage))
const isWaitingOnUs = computed(() => stageIndex.value >= 0 && props.enquiry.stage !== 'disbursed')

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

const facts = computed(() => {
  const { loan_purpose: purpose, city, tenure_months: months, updated } = props.enquiry
  return [purpose, city, formatTenure(months), updated && `Updated ${dateFormat.format(new Date(updated))}`]
    .filter(Boolean)
    .join(' · ')
})
</script>

<template>
  <article class="ec" :style="{ '--c': visual.color, '--s': visual.soft }">
    <div class="ec__head">
      <span class="ec__icon"><component :is="visual.icon" :size="20" aria-hidden="true" /></span>
      <div>
        <p class="ec__type">{{ enquiry.loan_type }}</p>
        <h3 class="ec__amount">{{ formatLoanAmount(enquiry.amount) }}</h3>
      </div>
      <span class="fc-chip ec__chip" :class="`fc-chip--${getStageBadgeVariant(enquiry)}`">
        {{ enquiry.action_needed ? 'Action needed' : getStageLabel(enquiry) }}
      </span>
    </div>

    <StageTracker :stage="enquiry.stage" />

    <p class="ec__next">
      <b v-if="enquiry.action_needed">{{ getStageLabel(enquiry) }}.</b>
      <b v-else-if="isWaitingOnUs">What happens next:</b>
      {{ getNextStepText(enquiry) }}
    </p>

    <div class="ec__foot">
      <p>{{ facts }}<br />Ref {{ enquiry.reference || enquiry.id }}</p>
      <!-- The ::after of this button covers the card, so the whole card opens it. -->
      <button type="button" class="fc-link ec__open" @click="emit('open', enquiry.id)">View details →</button>
    </div>
  </article>
</template>

<style scoped>
.ec {
  position: relative;
  padding: 20px;
  border: 1px solid var(--fc-line);
  border-radius: 18px;
  background: var(--fc-surface);
  transition: box-shadow 0.15s ease, transform 0.15s ease;
}

.ec:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 28px rgba(11, 42, 94, 0.09);
}

.ec__head {
  display: flex;
  align-items: center;
  gap: 14px;
}

.ec__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  color: var(--c);
  background: var(--s);
}

.ec__type {
  color: var(--fc-muted);
  font-size: 13px;
}

.ec__amount {
  font-family: var(--fc-display);
  font-size: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.ec__chip {
  margin-left: auto;
}

.ec__next {
  margin-top: 16px;
  padding: 11px 14px;
  border-radius: 12px;
  color: var(--fc-ink-2);
  background: var(--fc-page);
  font-size: 13px;
  line-height: 1.5;
}

.ec__next b {
  color: var(--fc-ink);
}

.ec__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  margin-top: 14px;
  color: var(--fc-muted);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.ec__open::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 18px;
}

.ec__open:focus-visible {
  outline: none;
}

.ec__open:focus-visible::after {
  outline: 2px solid var(--fc-blue);
  outline-offset: 2px;
}

@media (max-width: 640px) {
  .ec {
    padding: 16px;
  }

  .ec__icon {
    display: none;
  }

  .ec__amount {
    font-size: 19px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ec {
    transition: none;
  }
}
</style>
