<script setup>
import FinConnectLogo from '@/components/auth/FinConnectLogo.vue'
import LandingCalculator from '@/components/landing/LandingCalculator.vue'
import LandingFooter from '@/components/landing/LandingFooter.vue'
import LandingHero from '@/components/landing/LandingHero.vue'
import LenderNames from '@/components/landing/LenderNames.vue'
import LoanCards from '@/components/landing/LoanCards.vue'
import LoanSteps from '@/components/landing/LoanSteps.vue'
import ReviewScroller from '@/components/landing/ReviewScroller.vue'
import TrackingPreview from '@/components/landing/TrackingPreview.vue'

const SECTIONS = [
  { id: 'loans', label: 'Loan types' },
  { id: 'calculator', label: 'Eligibility' },
  { id: 'how', label: 'How it works' },
  { id: 'questions', label: 'Questions' },
]

const QUESTIONS = [
  {
    question: 'Does checking my eligibility affect my credit score?',
    answer: 'No. The calculator does its sums on this page. It does not ask for your PAN, contact a credit bureau or send your numbers anywhere.',
  },
  {
    question: 'How is the eligible amount worked out?',
    answer: 'We take half of your monthly take-home income, subtract the EMIs you already pay, and work out the loan that the remaining EMI could repay at the rate and tenure you choose. Lenders also look at your credit history, age and the property.',
  },
  {
    question: 'Who decides my final rate and amount?',
    answer: 'The lending partner does, after checking your documents. The figures on this page are estimates to help you plan.',
  },
  {
    question: 'What do I need to start an enquiry?',
    answer: 'A FinConnect account, the loan type and amount, your city and how you earn. You do not need to upload documents to send it. Our team tells you which ones are needed after reviewing your enquiry.',
  },
]

/* Scrolled here rather than by the router, which sends every navigation to the top. */
function goToSection(id) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
}
</script>

<template>
  <div class="lp">
    <header class="lp-wrap lp-header">
      <RouterLink to="/" aria-label="FinConnect home"><FinConnectLogo :height="42" /></RouterLink>
      <nav aria-label="On this page">
        <a v-for="item in SECTIONS" :key="item.id" :href="`#${item.id}`" @click.prevent="goToSection(item.id)">{{ item.label }}</a>
      </nav>
      <RouterLink to="/login" class="fc-btn fc-btn--secondary">Log in</RouterLink>
      <RouterLink to="/register" class="fc-btn">Create account</RouterLink>
    </header>

    <main>
      <LandingHero @check-eligibility="goToSection('calculator')" />

      <div class="lp-ground">
        <LoanCards class="lp-wrap" />
      </div>

      <div class="lp-tint">
        <LandingCalculator class="lp-wrap lp-section" />
      </div>

      <LoanSteps class="lp-wrap lp-section" />

      <div class="lp-tint">
        <TrackingPreview class="lp-wrap lp-section" />
      </div>

      <LenderNames class="lp-wrap lp-section" />

      <div class="lp-tint">
        <ReviewScroller class="lp-wrap lp-section" />
      </div>

      <section id="questions" class="lp-wrap lp-section lp-questions" aria-labelledby="questions-title">
        <h2 id="questions-title">Questions people ask first</h2>
        <div>
          <details v-for="(item, index) in QUESTIONS" :key="item.question" :open="index === 0">
            <summary>{{ item.question }}</summary>
            <p>{{ item.answer }}</p>
          </details>
        </div>
      </section>
    </main>

    <LandingFooter />
  </div>
</template>

<style scoped>
.lp {
  /* A wide, solid letter for the headings here; other pages keep theirs. */
  --fc-display: 'Anek Latin', 'Space Grotesk', 'Segoe UI', sans-serif;
  min-height: 100vh;
  overflow-x: clip; /* the review row is as wide as the screen, scrollbar included */
  background: var(--fc-surface);
  font-size: 16px;
  font-stretch: 112%;
  line-height: 1.55;
}

.lp-wrap {
  width: 100%;
  max-width: 1200px;
  margin-inline: auto;
  padding-inline: 28px;
}

/*
 * The page stands on the hill from the opening picture: it holds the loan
 * cards, and comes back under the footer. White and pale blue take turns in
 * between, so each section has its own place.
 */
.lp-ground {
  --lp-heading: #FFFFFF;
  --lp-lead: #C9D5F2;
  margin-top: -1px; /* no hairline between the hill and the ground */
  background: var(--fc-navy);
}

.lp-tint {
  background: var(--fc-blue-soft);
}

.lp :deep(h2) {
  color: var(--lp-heading, var(--fc-navy));
  font-family: var(--fc-display);
  font-size: clamp(28px, 3.5vw, 44px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.08;
  text-wrap: balance;
}

.lp :deep(.lp-lead) {
  max-width: 62ch;
  margin-top: 12px;
  color: var(--lp-lead, var(--fc-ink-2));
  font-size: 17px;
}

.lp-section {
  padding-block: 96px;
}

/* ---------- Header ---------- */

.lp-header {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 76px;
}

.lp-header nav {
  display: flex;
  gap: 26px;
  margin: 0 auto 0 16px;
}

.lp-header nav a {
  color: var(--fc-ink);
  font-size: 15px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.lp-header nav a:hover {
  text-decoration: underline;
  text-underline-offset: 6px;
}

.lp-header a:focus-visible,
.lp-questions summary:focus-visible {
  border-radius: 6px;
  outline: 2px solid var(--fc-blue);
  outline-offset: 4px;
}

.lp .fc-btn {
  border-radius: 12px;
}

/* ---------- Questions ---------- */

.lp-questions {
  display: grid;
  grid-template-columns: 0.7fr 1fr;
  gap: 64px;
}

.lp-questions > div {
  border-top: 1px solid var(--fc-line);
}

.lp-questions details {
  border-bottom: 1px solid var(--fc-line);
}

.lp-questions summary {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 0;
  font-size: 17px;
  font-weight: 600;
  list-style: none;
  cursor: pointer;
}

.lp-questions summary::-webkit-details-marker {
  display: none;
}

.lp-questions summary::after {
  flex: none;
  width: 11px;
  height: 11px;
  margin: 5px 3px 0 0;
  border: solid var(--fc-blue);
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
  content: '';
}

.lp-questions details[open] summary::after {
  margin-top: 11px;
  transform: rotate(-135deg);
}

.lp-questions details p {
  max-width: 68ch;
  padding: 0 40px 22px 0;
  color: var(--fc-ink-2);
}

/* Too narrow for the logo, five links and two buttons on one line. */
@media (max-width: 1040px) {
  .lp-header > a:first-child {
    margin-right: auto;
  }

  .lp-header nav {
    display: none;
  }
}

@media (max-width: 860px) {
  .lp-wrap {
    padding-inline: 18px;
  }

  .lp :deep(.lp-lead) {
    font-size: 16px;
  }

  .lp-header {
    gap: 8px;
  }

  .lp-header > a:first-child {
    zoom: 0.78;
  }

  .lp-header .fc-btn {
    padding: 0 12px;
    font-size: 14px;
  }

  .lp-section {
    padding-block: 64px;
  }

  .lp-questions {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
}

/* The narrowest phones: both header buttons still fit beside the logo. */
@media (max-width: 350px) {
  .lp .lp-header {
    gap: 8px;
    padding-inline: 12px;
  }

  .lp .lp-header .fc-btn {
    padding-inline: 9px;
    font-size: 13px;
  }

  .lp .lp-header :deep(.fc-logo) {
    zoom: 0.9; /* the logo sets its own width and height inline */
  }
}
</style>
