<script setup>
import { computed, ref, useId } from 'vue'
import { parseEstimateInput } from '@/services/loanEstimate'

/* A number the visitor can drag or type. Typed values apply on Enter or blur. */
const props = defineProps({
  label: { type: String, required: true },
  limits: { type: Object, required: true },
  prefix: { type: String, default: '' },
  suffix: { type: String, default: '' },
})
const model = defineModel({ type: Number, required: true })

const id = useId()
const draft = ref(null)

const formatted = computed(() => model.value.toLocaleString('en-IN', { maximumFractionDigits: props.limits.decimals ?? 0 }))
const spoken = computed(() => `${props.prefix}${formatted.value}${props.suffix ? ` ${props.suffix}` : ''}`)
const fill = computed(() => {
  const { min, max } = props.limits
  return `${((model.value - min) / (max - min)) * 100}%`
})

function commit() {
  if (draft.value === null) return
  model.value = parseEstimateInput(draft.value, props.limits, model.value)
  draft.value = null
}
</script>

<template>
  <div class="es">
    <div class="es-top">
      <label :for="id">{{ label }}</label>
      <span class="es-box" :class="{ 'es-box--short': suffix }">
        <span v-if="prefix" aria-hidden="true">{{ prefix }}</span>
        <input
          :id="id"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          :value="draft ?? formatted"
          @input="draft = $event.target.value"
          @change="commit"
          @blur="commit"
        />
        <small v-if="suffix">{{ suffix }}</small>
      </span>
    </div>
    <input
      v-model.number="model"
      class="es-range"
      type="range"
      :min="limits.min"
      :max="limits.max"
      :step="limits.step"
      :aria-label="`${label} slider`"
      :aria-valuetext="spoken"
      :style="{ '--fill': fill }"
    />
  </div>
</template>

<style scoped>
.es {
  margin-top: 20px;
}

.es-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.es-top label {
  font-size: 15px;
  font-weight: 500;
}

.es-box {
  display: flex;
  flex: none;
  align-items: center;
  padding: 0 10px;
  border: 1px solid var(--fc-field-line);
  border-radius: 9px;
  background: var(--fc-surface);
}

.es-box:focus-within {
  border-color: var(--fc-blue);
  outline: 1px solid var(--fc-blue);
}

.es-box input {
  width: 98px;
  height: 40px;
  border: 0;
  outline: 0;
  background: none;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.es-box--short input {
  width: 48px;
}

.es-box small {
  margin-left: 5px;
  color: var(--fc-muted);
  font-size: 14px;
}

.es-range {
  width: 100%;
  height: 32px;
  margin: 0;
  background: none;
  appearance: none;
  cursor: grab;
}

.es-range:active {
  cursor: grabbing;
}

.es-range:focus-visible {
  border-radius: 8px;
  outline: 2px solid var(--fc-blue);
  outline-offset: 2px;
}

.es-range::-webkit-slider-runnable-track {
  height: 8px;
  border-radius: 8px;
  background: linear-gradient(90deg, var(--fc-blue) var(--fill), #DCE1EA var(--fill));
}

.es-range::-moz-range-track {
  height: 8px;
  border-radius: 8px;
  background: linear-gradient(90deg, var(--fc-blue) var(--fill), #DCE1EA var(--fill));
}

.es-range::-webkit-slider-thumb {
  width: 28px;
  height: 28px;
  margin-top: -10px;
  border: 7px solid var(--fc-blue);
  border-radius: 50%;
  background: #FFFFFF;
  box-shadow: 0 2px 8px rgba(6, 27, 66, 0.28);
  appearance: none;
}

.es-range::-moz-range-thumb {
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  border: 7px solid var(--fc-blue);
  border-radius: 50%;
  background: #FFFFFF;
  box-shadow: 0 2px 8px rgba(6, 27, 66, 0.28);
}
</style>
