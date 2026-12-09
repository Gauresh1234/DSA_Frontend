<script setup>
import { Check } from '@lucide/vue'

/*
 * Showcase panel for short multi-step flows (email verification,
 * password reset): a floating hero icon and a checklist of steps.
 *
 * steps: [{ key, label, icon, state: 'done' | 'current' | 'upcoming' }]
 */
defineProps({
  icon: { type: [Object, Function], required: true },
  steps: { type: Array, required: true },
})
</script>

<template>
  <div class="journey">
    <div class="journey__hero" aria-hidden="true">
      <component :is="icon" :size="44" />
      <span class="journey__spark journey__spark--1"></span>
      <span class="journey__spark journey__spark--2"></span>
      <span class="journey__spark journey__spark--3"></span>
    </div>

    <ol class="journey__steps">
      <li v-for="item in steps" :key="item.key" class="journey__step" :class="`is-${item.state}`">
        <span class="journey__icon">
          <Check v-if="item.state === 'done'" :size="16" aria-hidden="true" />
          <component :is="item.icon" v-else :size="16" aria-hidden="true" />
        </span>
        <span>{{ item.label }}</span>
        <span class="sr-only">
          {{ item.state === 'done' ? '(completed)' : item.state === 'current' ? '(current step)' : '' }}
        </span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.journey {
  display: grid;
  justify-items: center;
  gap: 32px;
}

.journey__hero {
  position: relative;
  display: grid;
  place-items: center;
  width: 120px;
  height: 120px;
  border-radius: 36px;
  color: #031331;
  background: linear-gradient(145deg, #F5D477, #D9A323);
  box-shadow: 0 24px 50px -16px rgba(217, 163, 35, 0.7);
  transform: rotate(-6deg);
  animation: fc-float 5s ease-in-out infinite;
}

.journey__spark {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.journey__spark--1 { top: -14px; right: -10px; background: #2F6FEB; }
.journey__spark--2 { bottom: -8px; left: -16px; width: 16px; height: 16px; background: #7A5AF8; }
.journey__spark--3 { top: 30px; left: -26px; width: 8px; height: 8px; background: #0E9F77; }

.journey__steps {
  display: grid;
  gap: 10px;
  width: min(100%, 340px);
  margin: 0;
  padding: 0;
  list-style: none;
}

.journey__step {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  color: #8296B6;
  background: rgba(255, 255, 255, 0.04);
  font-size: 14px;
  font-weight: 700;
  transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease;
}

.journey__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.06);
  transition: background-color 0.25s ease, color 0.25s ease;
}

.journey__step.is-done {
  color: #DCE6F7;
}

.journey__step.is-done .journey__icon {
  color: #FFFFFF;
  background: #0E9F77;
}

.journey__step.is-current {
  border-color: rgba(245, 212, 119, 0.5);
  color: #FFFFFF;
  background: rgba(217, 163, 35, 0.14);
}

.journey__step.is-current .journey__icon {
  color: #031331;
  background: #F5D477;
}

@media (prefers-reduced-motion: reduce) {
  .journey__hero {
    animation: none;
  }

  .journey__step,
  .journey__icon {
    transition: none;
  }
}
</style>
