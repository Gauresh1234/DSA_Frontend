<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

/* Cut from "Modern house exterior glows with lights" by Arthur Baudry, Unsplash
   licence: https://unsplash.com/photos/4vioYQ9Nn9Y */
import house from '@/assets/landing/hero-house.webp'
import houseSmall from '@/assets/landing/hero-house-1000.webp'
import { ENQUIRY_TRACKER_STAGES } from '@/services/enquiryStages'

defineEmits(['check-eligibility'])

/* The card in the sky and the gold line under the headline walk through the
   real enquiry stages together, over and over. */
const stage = ref(0)
let timer = 0

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  timer = setInterval(() => {
    stage.value = (stage.value + 1) % ENQUIRY_TRACKER_STAGES.length
  }, 1900)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <section class="lh" aria-labelledby="hero-title">
    <div class="lh-sky" aria-hidden="true">
      <svg v-for="n in 4" :key="n" :class="`lh-cloud lh-cloud--${n}`" viewBox="0 0 120 50">
        <path d="M20 46a16 16 0 0 1 0-32 1 1 0 0 1 2 0A24 24 0 0 1 67 12a17 17 0 0 1 27 7 14 14 0 0 1 6 27Z" fill="#fff" />
      </svg>
    </div>

    <div class="lh-text">
      <h1 id="hero-title">
        Your home loan, handled from
        <span class="lh-way">enquiry to payout<i :style="{ '--done': (stage + 1) / ENQUIRY_TRACKER_STAGES.length }" aria-hidden="true"></i></span>
      </h1>
      <p><strong>Tell us once what you need.</strong> We find a lender that suits you and show you every stage until the money is paid.</p>
      <div class="lh-actions">
        <RouterLink to="/enquiries/new" class="fc-btn">Start an enquiry</RouterLink>
        <button type="button" class="fc-btn fc-btn--secondary" @click="$emit('check-eligibility')">Check my eligibility</button>
      </div>
    </div>

    <div class="lh-scene">
      <img
        :src="house"
        :srcset="`${houseSmall} 1000w, ${house} 2000w`"
        sizes="(max-width: 860px) 122vw, min(58vw, 920px)"
        width="2000"
        height="1094"
        alt="A modern white two-storey home with warm lit windows and a garden"
        fetchpriority="high"
      />
      <!-- Sized with the photo, so the hill always meets the garden. -->
      <svg class="lh-hill" viewBox="0 0 1334 790" aria-hidden="true">
        <path d="M-2600 725C-1700 725-900 575-300 575C0 575 330 700 700 700C950 700 1150 655 1334 600L1700 480V900H-2600Z" fill="var(--fc-navy)" />
        <path d="M-2600 725C-1700 725-900 575-300 575C0 575 330 700 700 700C950 700 1150 655 1334 600L1700 480" fill="none" stroke="var(--fc-gold-light)" stroke-width="5" />
      </svg>
    </div>

    <div class="lh-card" aria-hidden="true">
      <span>Example enquiry</span>
      <strong>{{ ENQUIRY_TRACKER_STAGES[stage].label }}</strong>
      <span class="lh-bar">
        <i v-for="(item, index) in ENQUIRY_TRACKER_STAGES" :key="item.key" :class="{ 'is-on': index <= stage }"></i>
      </span>
    </div>
  </section>
</template>

<style scoped>
.lh {
  position: relative;
  display: flex;
  align-items: center;
  min-height: min(690px, calc(100svh - 76px));
  overflow: hidden;
  background: linear-gradient(100deg, #F6F9FF 5%, #DDEDFF 48%, #A9D6FB 100%);
}

/* Text lines up with the page's left edge. */
.lh-text {
  position: relative;
  z-index: 2;
  padding: 48px 0 136px max(28px, calc(50% - 572px));
}

.lh h1 {
  max-width: 10em;
  color: var(--fc-navy);
  font-family: var(--fc-display);
  font-size: clamp(40px, 4.6vw, 66px);
  font-weight: 750;
  letter-spacing: -0.025em;
  line-height: 1;
}

/* From enquiry to payout: the line reaches the end when the money is paid. */
.lh-way {
  display: inline-block;
  white-space: nowrap;
}

.lh-way i {
  display: block;
  height: 0.1em;
  margin-top: 0.17em;
  overflow: hidden;
  border-radius: 1em;
  background: #C3D7F6;
}

.lh-way i::before {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #E3AC2B;
  content: '';
  transform: translateX(calc((var(--done) - 1) * 100%));
  transition: transform 0.7s cubic-bezier(0.3, 0.7, 0.2, 1);
}

.lh p {
  max-width: 42ch;
  margin: 24px 0 28px;
  color: var(--fc-ink-2);
  font-size: 19px;
}

.lh p strong {
  color: var(--fc-navy);
  font-weight: 600;
}

.lh-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.lh .fc-btn {
  min-height: 52px;
  padding: 0 24px;
  border-radius: 12px;
  font-size: 16px;
}

/* ---------- House and hill ---------- */

.lh-scene {
  position: absolute;
  right: 0;
  bottom: 0;
  width: min(58%, 920px);
  aspect-ratio: 1334 / 790;
}

.lh-scene img {
  display: block;
  width: 100%;
  height: auto;
  animation: lh-arrive 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}

.lh-hill {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

@keyframes lh-arrive {
  from {
    opacity: 0;
    transform: translateY(9%);
  }
}

/* ---------- Sky ---------- */

.lh-cloud {
  position: absolute;
  left: 0;
  animation: lh-drift 80s linear infinite;
}

.lh-cloud--1 {
  top: 7%;
  width: 170px;
  opacity: 0.95;
  animation-delay: -48s;
}

.lh-cloud--2 {
  top: 24%;
  width: 110px;
  opacity: 0.75;
  animation-duration: 105s;
  animation-delay: -88s;
}

.lh-cloud--3 {
  top: 40%;
  width: 140px;
  opacity: 0.8;
  animation-duration: 95s;
  animation-delay: -52s;
}

.lh-cloud--4 {
  top: 4%;
  width: 90px;
  opacity: 0.7;
  animation-duration: 120s;
  animation-delay: -30s;
}

@keyframes lh-drift {
  from {
    transform: translateX(-200px);
  }

  to {
    transform: translateX(100vw);
  }
}

/* ---------- Tracker card ---------- */

.lh-card {
  position: absolute;
  top: 26px;
  right: max(28px, calc(50% - 572px));
  display: grid;
  gap: 2px;
  width: 196px;
  padding: 12px 16px 14px;
  border-radius: 14px;
  color: var(--fc-ink-2);
  background: #FFFFFF;
  box-shadow: 0 14px 34px rgba(6, 27, 66, 0.16);
  font-size: 13px;
}

.lh-card strong {
  color: var(--fc-navy);
  font-family: var(--fc-display);
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
}

.lh-bar {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  margin-top: 6px;
}

.lh-bar i {
  height: 5px;
  border-radius: 3px;
  background: #DCE5F6;
  transition: background-color 0.4s;
}

.lh-bar .is-on {
  background: var(--fc-blue);
}

@media (max-width: 860px) {
  .lh {
    display: block;
    min-height: 0;
  }

  .lh-text {
    width: auto;
    padding: 40px 18px 0;
  }

  .lh h1 {
    font-size: clamp(30px, 10.2vw, 54px);
  }

  .lh p {
    margin: 20px 0 24px;
    font-size: 17px;
  }

  /* Side by side and equally tall on a phone. */
  .lh-actions {
    gap: 10px;
  }

  .lh .fc-btn {
    padding: 0 15px;
    font-size: 15px;
    white-space: nowrap;
  }

  /* Wider than the screen, so the house itself fills it. */
  .lh-scene {
    position: relative;
    width: 122%;
    margin: 20px 0 0 -22%;
  }

  .lh-card {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lh-scene img,
  .lh-cloud {
    animation: none;
  }

  .lh-way i::before {
    transition: none;
  }

  .lh-cloud--1 {
    left: 46%;
  }

  .lh-cloud--2 {
    left: 72%;
  }

  .lh-cloud--3 {
    left: 34%;
  }

  .lh-cloud--4 {
    left: 14%;
  }
}
</style>
