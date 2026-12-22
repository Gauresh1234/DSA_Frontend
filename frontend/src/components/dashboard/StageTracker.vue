<script setup>
import { computed } from 'vue'

import { getStepState } from '@/services/dashboardSummary'
import { ENQUIRY_TRACKER_STAGES, getStageTrackerIndex } from '@/services/enquiryStages'

/* Six named steps on a wide screen, one bar with "Step n of 6" on a phone. */
const props = defineProps({
  stage: { type: String, default: '' },
})

const stageIndex = computed(() => getStageTrackerIndex(props.stage))
</script>

<template>
  <div v-if="stageIndex >= 0">
    <ol class="st__steps" aria-label="Enquiry progress">
      <li
        v-for="(step, index) in ENQUIRY_TRACKER_STAGES"
        :key="step.key"
        :class="getStepState(stage, index)"
        :aria-current="index === stageIndex ? 'step' : undefined"
      >
        <i aria-hidden="true">{{ getStepState(stage, index) === 'done' ? '✓' : '' }}</i>
        {{ step.label }}
      </li>
    </ol>

    <div class="st__mini">
      <div class="st__bar" aria-hidden="true">
        <span
          v-for="(step, index) in ENQUIRY_TRACKER_STAGES"
          :key="step.key"
          :class="getStepState(stage, index)"
        ></span>
      </div>
      <p>Step {{ stageIndex + 1 }} of {{ ENQUIRY_TRACKER_STAGES.length }} · <b>{{ ENQUIRY_TRACKER_STAGES[stageIndex].label }}</b></p>
    </div>
  </div>
</template>

<style scoped>
.st__steps {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin: 20px 0 0;
  padding: 0;
  list-style: none;
}

.st__steps li {
  position: relative;
  color: var(--fc-muted);
  font-size: 11.5px;
  text-align: center;
}

.st__steps li::before {
  content: "";
  position: absolute;
  top: 10px;
  left: -50%;
  width: 100%;
  height: 3px;
  background: var(--fc-line);
}

.st__steps li:first-child::before {
  display: none;
}

.st__steps i {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  margin: 0 auto 6px;
  border: 2px solid var(--fc-field-line);
  border-radius: 50%;
  background: var(--fc-surface);
  font-size: 12px;
  font-style: normal;
  font-weight: 700;
}

.st__steps .done::before,
.st__steps .current::before {
  background: var(--fc-green);
}

.st__steps .done i {
  border-color: var(--fc-green);
  color: #FFFFFF;
  background: var(--fc-green);
}

.st__steps .current {
  color: var(--fc-blue-deep);
  font-weight: 700;
}

.st__steps .current i {
  border: 6px solid var(--fc-blue);
  box-shadow: 0 0 0 4px rgba(29, 78, 216, 0.12);
}

.st__mini {
  display: none;
  margin-top: 16px;
}

.st__bar {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
}

.st__bar span {
  height: 6px;
  border-radius: 99px;
  background: var(--fc-line);
}

.st__bar .done {
  background: var(--fc-green);
}

.st__bar .current {
  background: var(--fc-blue);
}

.st__mini p {
  margin-top: 7px;
  color: var(--fc-muted);
  font-size: 12px;
}

@media (max-width: 640px) {
  .st__steps {
    display: none;
  }

  .st__mini {
    display: block;
  }
}
</style>
