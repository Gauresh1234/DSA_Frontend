<script setup>
import { computed } from 'vue'
import { Check } from '@lucide/vue'

/*
 * Password strength meter shared by registration and password reset.
 * Only the 12-character minimum is enforced by the backend; the other
 * checks are guidance that raises the strength score.
 */
const props = defineProps({
  password: { type: String, default: '' },
})

const checks = computed(() => ({
  length: props.password.length >= 12,
  uppercase: /[A-Z]/.test(props.password),
  lowercase: /[a-z]/.test(props.password),
  number: /[0-9]/.test(props.password),
  special: /[^A-Za-z0-9]/.test(props.password),
}))

const requirements = computed(() => [
  { key: 'length', label: '12+ characters', met: checks.value.length },
  { key: 'uppercase', label: 'A–Z', met: checks.value.uppercase },
  { key: 'lowercase', label: 'a–z', met: checks.value.lowercase },
  { key: 'number', label: '0–9', met: checks.value.number },
  { key: 'special', label: 'Symbol', met: checks.value.special },
])

const meter = computed(() => {
  const score = Object.values(checks.value).filter(Boolean).length

  // Shorter than 12 characters is never more than "Weak": the backend rejects it.
  if (!props.password) return { level: 0, label: 'Not set', tone: 'none' }
  if (score <= 2 || !checks.value.length) return { level: 1, label: 'Weak', tone: 'weak' }
  if (score === 3) return { level: 2, label: 'Fair', tone: 'fair' }
  if (score === 4) return { level: 3, label: 'Good', tone: 'good' }
  return { level: 4, label: 'Strong', tone: 'strong' }
})
</script>

<template>
  <div class="pw" :class="`is-${meter.tone}`">
    <div class="pw__head">
      <span class="pw__title">Password strength</span>
      <span class="pw__label" aria-live="polite">{{ meter.label }}</span>
    </div>

    <div class="pw__bars" aria-hidden="true">
      <span v-for="n in 4" :key="n" class="pw__bar" :class="{ 'is-on': n <= meter.level }"></span>
    </div>

    <ul class="pw__checks">
      <li v-for="item in requirements" :key="item.key" :class="{ 'is-met': item.met }">
        <span class="pw__tick" aria-hidden="true"><Check :size="11" :stroke-width="3" /></span>
        {{ item.label }}
        <span class="sr-only">{{ item.met ? '(met)' : '(not met)' }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.pw {
  --tone: #C9D3E0;
  --tone-ink: #556277;

  display: grid;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid var(--fc-line);
  border-radius: 10px;
  background: var(--fc-surface);
}

.pw.is-weak { --tone: #E5484D; --tone-ink: #C4281C; }
.pw.is-fair { --tone: #F08A24; --tone-ink: #B45309; }
.pw.is-good { --tone: #1D4ED8; --tone-ink: #1E3A8A; }
.pw.is-strong { --tone: #15803D; --tone-ink: var(--fc-green-ink); }

.pw__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
}

.pw__title {
  color: var(--fc-muted);
  font-weight: 600;
}

.pw__label {
  color: var(--tone-ink);
  font-weight: 700;
}

.pw__bars {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.pw__bar {
  height: 6px;
  border-radius: 999px;
  background: var(--fc-line);
  overflow: hidden;
  position: relative;
}

.pw__bar::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--tone);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.3s ease, background-color 0.3s ease;
}

.pw__bar.is-on::after {
  transform: scaleX(1);
}

.pw__checks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pw__checks li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 5px;
  border: 1px solid var(--fc-line);
  border-radius: 999px;
  color: var(--fc-muted);
  background: #FFFFFF;
  font-size: 12px;
  font-weight: 600;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.pw__tick {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: transparent;
  background: var(--fc-line);
  transition: background-color 0.2s ease, color 0.2s ease;
}

.pw__checks li.is-met {
  border-color: var(--fc-green-line);
  color: var(--fc-green-ink);
  background: var(--fc-green-soft);
}

.pw__checks li.is-met .pw__tick {
  color: #FFFFFF;
  background: var(--fc-green);
}

@media (prefers-reduced-motion: reduce) {
  .pw__bar::after,
  .pw__checks li,
  .pw__tick {
    transition: none;
  }
}
</style>
