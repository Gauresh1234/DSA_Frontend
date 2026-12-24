<script setup>
import FinConnectLogo from '@/components/auth/FinConnectLogo.vue'
import { SUPPORT_EMAIL } from '@/config/contact'
import { LOAN_OPTIONS } from '@/config/loanCatalog'

const year = new Date().getFullYear()

const COLUMNS = [
  { title: 'Loans', links: LOAN_OPTIONS.map(({ label }) => ({ label, to: { path: '/enquiries/new', query: { loan_type: label } } })) },
  {
    title: 'Your account',
    links: [
      { label: 'Log in', to: '/login' },
      { label: 'Create account', to: '/register' },
      { label: 'Reset password', to: '/forgot-password' },
    ],
  },
  {
    title: 'Help and policies',
    links: [
      { label: 'Help', to: '/help' },
      { label: 'Terms', to: '/terms' },
      { label: 'Privacy', to: '/privacy' },
    ],
  },
]
</script>

<template>
  <footer class="lf">
    <!-- The hill from the opening picture, rising the other way. -->
    <svg class="lf-hill" viewBox="0 0 1440 130" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 20C200 95 420 128 700 104C980 80 1180 4 1440 34V130H0Z" fill="var(--fc-navy)" />
      <path d="M0 20C200 95 420 128 700 104C980 80 1180 4 1440 34" fill="none" stroke="var(--fc-gold-light)" stroke-width="3" vector-effect="non-scaling-stroke" />
    </svg>
    <div class="lf-in">
      <div class="lf-top">
        <div class="lf-contact">
          <FinConnectLogo class="lf-logo" variant="dark" :height="46" />
          <p>Questions about a loan? Write to us.</p>
          <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a>
        </div>
        <nav v-for="column in COLUMNS" :key="column.title" :aria-label="column.title">
          <h2>{{ column.title }}</h2>
          <RouterLink v-for="link in column.links" :key="link.label" :to="link.to">{{ link.label }}</RouterLink>
        </nav>
      </div>
      <div class="lf-end">
        <span>&copy; {{ year }} FinConnect</span>
        <p>Figures on this page are estimates. Your lending partner sets the final amount, rate and tenure.</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.lf {
  color: #C9D5F2;
  font-size: 15px;
}

.lf-hill {
  display: block;
  width: 100%;
  height: clamp(56px, 9vw, 130px);
}

.lf-in {
  margin-top: -1px;
  padding: 36px max(28px, calc(50% - 572px)) 32px;
  background: var(--fc-navy);
}

.lf-top {
  display: grid;
  grid-template-columns: 1.7fr 1fr 1fr 1fr;
  gap: 40px;
}

/* The logo crop has a near-black backdrop; "lighten" lets the navy through. */
.lf-logo {
  mix-blend-mode: lighten;
}

.lf-contact p {
  margin: 20px 0 4px;
}

.lf-contact a {
  color: var(--fc-gold-light);
  font-size: 17px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.lf nav {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.lf nav h2 {
  margin-bottom: 8px;
  color: #FFFFFF;
  font-family: var(--fc-display);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0;
}

.lf nav a {
  padding: 6px 0;
  color: inherit;
  text-decoration: none;
}

.lf a:hover {
  color: #FFFFFF;
  text-decoration: underline;
  text-underline-offset: 4px;
}

.lf a:focus-visible {
  border-radius: 4px;
  outline: 2px solid var(--fc-gold-light);
  outline-offset: 3px;
}

.lf-end {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 28px;
  margin-top: 48px;
  padding-top: 24px;
  border-top: 1px solid rgba(255, 255, 255, 0.15);
  color: #A9B9DE;
  font-size: 14px;
}

@media (max-width: 1040px) {
  .lf-top {
    grid-template-columns: repeat(3, 1fr);
  }

  .lf-contact {
    grid-column: 1 / -1;
  }
}

@media (max-width: 860px) {
  .lf-in {
    padding: 28px 18px;
  }

  .lf-top {
    grid-template-rows: auto auto 1fr;
    grid-template-columns: 1fr 1fr;
    gap: 32px 20px;
  }

  /* The long list on the left, the two short ones on the right. */
  .lf nav:nth-of-type(1) {
    grid-row: span 2;
  }
}
</style>
