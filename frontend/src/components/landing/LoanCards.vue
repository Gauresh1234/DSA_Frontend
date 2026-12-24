<script setup>
import { LOAN_OPTIONS } from '@/config/loanCatalog'
import { SCENE_CSS, getLoanScene } from './loanScenes'

const SKIES = {
  'Purchase - Under Construction': 'day',
  'Balance Transfer': 'day',
  Plot: 'sunny',
  'Plot + Construction': 'day',
}

const cards = LOAN_OPTIONS.map(({ label, summary }) => ({
  name: label,
  summary,
  sky: SKIES[label] ?? 'night',
  scene: getLoanScene(label),
}))
</script>

<template>
  <section id="loans" class="lk" aria-labelledby="loans-title">
    <component :is="'style'">{{ SCENE_CSS }}</component>
    <h2 id="loans-title">Seven loans, one enquiry form</h2>
    <p class="lp-lead">Pick the one closest to your plan. You can change it later.</p>

    <div class="lk-grid">
      <RouterLink
        v-for="card in cards"
        :key="card.name"
        class="lk-card"
        :class="`lk-card--${card.sky}`"
        :to="{ path: '/enquiries/new', query: { loan_type: card.name } }"
      >
        <span class="lk-text">
          <strong>{{ card.name }}</strong>
          <span>{{ card.summary }}</span>
        </span>
        <!-- Fixed drawings from loanScenes.js, never user input. -->
        <svg class="scene" viewBox="0 0 480 220" preserveAspectRatio="xMidYMax meet" aria-hidden="true" v-html="card.scene"></svg>
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
/*
 * The heading and all seven cards fit on one screen: the grid takes the height
 * the heading leaves, within limits that keep the cards readable.
 */
.lk {
  padding-block: 46px 64px;
}

.lk-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: minmax(0, 1fr);
  gap: 16px;
  height: clamp(440px, calc(100svh - 184px), 640px);
  margin-top: 24px;
}

.lk-card {
  position: relative;
  grid-column: span 3;
  overflow: hidden;
  border-radius: 16px;
  color: #FFFFFF;
  text-decoration: none;
}

.lk-card:nth-child(-n + 3) {
  grid-column: span 4;
}

.lk-card--night {
  background: linear-gradient(#0E3172, #163F9F 45%, #1D4ED8 85%, #5C86F0);
}

.lk-card--day {
  background: linear-gradient(#163F9F, #1D4ED8 50%, #8FB0FA);
}

.lk-card--sunny {
  background: linear-gradient(#163F9F, #1D4ED8 45%, #F5D477 95%);
}

.lk-card:hover {
  color: #FFFFFF;
}

.lk-card:focus-visible {
  outline: 3px solid var(--fc-gold-light);
  outline-offset: 3px;
}

.lk-text {
  position: relative;
  z-index: 1;
  display: block;
  padding: 16px 18px;
}

.lk-text strong {
  display: block;
  font-family: var(--fc-display);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.lk-card:hover strong {
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}

.lk-text span {
  display: block;
  margin-top: 4px;
  color: #E3EAFA;
  font-size: 14px;
  line-height: 1.4;
}

/* Drawings run past their viewBox, so a card wider than the scene is still filled. */
.scene {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 62%;
  overflow: visible;
}

/* Two columns, with the last card across both. Names only, to keep one screen. */
@media (max-width: 860px) {
  .lk {
    padding-block: 28px 40px;
  }

  .lk-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    height: clamp(460px, calc(100svh - 194px), 680px);
    margin-top: 16px;
  }

  .lk-card,
  .lk-card:nth-child(-n + 3) {
    grid-column: auto;
    border-radius: 14px;
  }

  .lk-card:last-child {
    grid-column: 1 / -1;
  }

  .lk-text {
    padding: 10px 12px;
  }

  .lk-text strong {
    font-size: 15px;
  }

  .lk-text span {
    display: none;
  }
}
</style>
