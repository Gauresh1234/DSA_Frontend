<script setup>
import { computed } from 'vue'

/*
 * Six separate digit boxes for one-time codes.
 * - Typing moves to the next box; Backspace moves back.
 * - Pasting or SMS/email autofill fills all boxes at once.
 * - The value is always a contiguous string of digits (v-model).
 */
const props = defineProps({
  modelValue: { type: String, default: '' },
  length: { type: Number, default: 6 },
  invalid: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  label: { type: String, default: 'Verification code' },
  describedBy: { type: String, default: undefined },
  idPrefix: { type: String, default: 'otp' },
})

const emit = defineEmits(['update:modelValue', 'complete'])

// Function refs keep the boxes in index order (array refs in v-for do not
// guarantee order).
const inputs = []

const digits = computed(() =>
  Array.from({ length: props.length }, (_, index) => props.modelValue[index] || '')
)

function focusBox(index) {
  const box = inputs[Math.max(0, Math.min(index, props.length - 1))]
  box?.focus()
  box?.select()
}

function commit(value) {
  const clean = value.replace(/\D/g, '').slice(0, props.length)
  emit('update:modelValue', clean)

  if (clean.length === props.length) {
    emit('complete', clean)
  }

  return clean
}

function onInput(index, event) {
  const typed = event.target.value.replace(/\D/g, '')

  if (!typed) {
    event.target.value = digits.value[index]
    return
  }

  const current = props.modelValue
  const next = commit(current.slice(0, index) + typed + current.slice(index + typed.length))

  event.target.value = next[index] || ''
  focusBox(Math.min(index + typed.length, props.length - 1))
}

function onKeydown(index, event) {
  const current = props.modelValue

  if (event.key === 'Backspace') {
    event.preventDefault()

    if (digits.value[index]) {
      commit(current.slice(0, index) + current.slice(index + 1))
    } else if (index > 0) {
      commit(current.slice(0, index - 1) + current.slice(index))
      focusBox(index - 1)
    }
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    focusBox(index - 1)
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    focusBox(Math.min(index + 1, current.length))
  }
}

function onPaste(index, event) {
  event.preventDefault()
  const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '')
  if (!pasted) return

  const next = commit(props.modelValue.slice(0, index) + pasted)
  focusBox(Math.min(next.length, props.length - 1))
}

function onFocus(index, event) {
  // Keep the code contiguous: jump to the first empty box.
  if (index > props.modelValue.length) {
    focusBox(props.modelValue.length)
    return
  }

  event.target.select()
}

function focus() {
  focusBox(Math.min(props.modelValue.length, props.length - 1))
}

defineExpose({ focus })
</script>

<template>
  <div
    class="otp"
    :class="{ 'is-invalid': invalid }"
    role="group"
    :aria-label="label"
    :aria-describedby="describedBy"
  >
    <input
      v-for="(digit, index) in digits"
      :id="index === 0 ? idPrefix : `${idPrefix}-${index}`"
      :key="index"
      :ref="el => { inputs[index] = el }"
      class="otp__box"
      :class="{ 'is-filled': digit }"
      type="text"
      inputmode="numeric"
      pattern="[0-9]*"
      :autocomplete="index === 0 ? 'one-time-code' : 'off'"
      :maxlength="index === 0 ? length : 1"
      :value="digit"
      :disabled="disabled"
      :aria-label="`Digit ${index + 1} of ${length}`"
      :aria-invalid="invalid ? 'true' : 'false'"
      @input="onInput(index, $event)"
      @keydown="onKeydown(index, $event)"
      @paste="onPaste(index, $event)"
      @focus="onFocus(index, $event)"
    />
  </div>
</template>

<style scoped>
.otp {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.otp__box {
  width: 48px;
  height: 56px;
  padding: 0;
  border: 1px solid var(--fc-field-line);
  border-radius: 8px;
  color: var(--fc-ink);
  background: var(--fc-surface);
  font-family: var(--fc-display);
  font-size: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
  caret-color: var(--fc-blue);
}

.otp__box:focus {
  border-color: var(--fc-blue);
  outline: 2px solid var(--fc-blue);
  outline-offset: 0;
}

.otp.is-invalid .otp__box {
  border-color: var(--fc-red);
}

.otp__box:disabled {
  color: var(--fc-muted);
  background: var(--fc-page);
  cursor: not-allowed;
}

@media (max-width: 400px) {
  .otp {
    gap: 6px;
  }

  .otp__box {
    width: 42px;
    height: 50px;
    font-size: 20px;
  }
}
</style>
