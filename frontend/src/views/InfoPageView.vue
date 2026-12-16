<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Info } from '@lucide/vue'

import PortalLayout from '@/components/PortalLayout.vue'

/*
 * Terms, Privacy and Help pages.
 *
 * DEMO CONTENT: the text below is placeholder copy for the demo. It is
 * not legal advice. Replace it with FinConnect's approved terms and
 * privacy policy before going live.
 */

const route = useRoute()
const router = useRouter()

const PAGES = {
  terms: {
    label: 'Terms',
    title: 'Terms of Service',
    intro: 'The rules for using the FinConnect customer portal.',
    sections: [
      {
        heading: 'Using FinConnect',
        body: 'FinConnect connects customers with lending partners. You must give accurate, current details when you register and keep them up to date.',
      },
      {
        heading: 'Your account',
        body: 'You are responsible for keeping your password and security answers private. Tell us straight away if you think someone else has used your account.',
      },
      {
        heading: 'Loan information',
        body: 'Loan details and EMI estimates shown in the portal are for planning only. Final rates, amounts and tenures are set by the lending partner after an eligibility check.',
      },
      {
        heading: 'Changes to these terms',
        body: 'We may update these terms. We will let you know about important changes before they take effect.',
      },
    ],
  },
  privacy: {
    label: 'Privacy',
    title: 'Privacy Policy',
    intro: 'What we collect, why we collect it and how we protect it.',
    sections: [
      {
        heading: 'What we collect',
        body: 'Your name, email address, username, mobile number, password (stored only as a secure hash) and answers to your security questions.',
      },
      {
        heading: 'Why we use it',
        body: 'To create and secure your account, verify your email, help you recover access and connect you with lending partners when you apply.',
      },
      {
        heading: 'How we protect it',
        body: 'Passwords are hashed with Argon2id, sessions expire automatically, and sign-in attempts are rate limited to block automated attacks.',
      },
      {
        heading: 'Your choices',
        body: 'You can ask to see, correct or delete your personal data by contacting FinConnect support.',
      },
    ],
  },
  help: {
    label: 'Help',
    title: 'Help centre',
    intro: 'Quick answers and shortcuts for common account tasks.',
    sections: [
      {
        heading: 'I did not receive my account or reset email',
        body: 'Check your spam or promotions folder for the verification or password-reset link. If it has not arrived, request a new reset email or contact FinConnect support.',
      },
      {
        heading: 'I forgot my password',
        body: 'Use “Forgot password” on the sign-in page and enter your email address. We will email a reset link so you can set a new password.',
      },
      {
        heading: 'My account is locked after too many attempts',
        body: 'For your security, sign-in is paused after repeated failed attempts. Wait 15 minutes and try again.',
      },
    ],
  },
}

const shortcuts = [
  { to: '/register', label: 'Create an account' },
  { to: '/login', label: 'Log in' },
  { to: '/forgot-password', label: 'Reset password' },
]

const pageKey = computed(() => (PAGES[route.meta.page] ? route.meta.page : 'terms'))
const page = computed(() => PAGES[pageKey.value])

function goBack() {
  // window.history.state.back is set by vue-router when there is an
  // in-app page to return to (not the case in a freshly opened tab).
  if (window.history.state?.back) {
    router.back()
  } else {
    router.push('/register')
  }
}
</script>

<template>
  <PortalLayout context="Help and policies">
    <template #actions>
      <button type="button" class="fc-btn fc-btn--secondary" @click="goBack">
        <ArrowLeft :size="16" aria-hidden="true" />
        Back
      </button>
    </template>

    <template #nav>
      <div class="fc-card">
        <ul class="fc-steps" aria-label="Information pages">
          <li v-for="(item, key) in PAGES" :key="key">
            <RouterLink
              :to="`/${key}`"
              class="fc-step info-link"
              :class="{ 'is-current': key === pageKey }"
              :aria-current="key === pageKey ? 'page' : undefined"
            >
              {{ item.title }}
            </RouterLink>
          </li>
        </ul>
      </div>
      <div class="fc-card fc-stack-xs">
        <span class="fc-nav__summary-label">Go to</span>
        <RouterLink v-for="item in shortcuts" :key="item.to" :to="item.to" class="fc-link">
          {{ item.label }}
        </RouterLink>
      </div>
    </template>

    <div>
      <h1 class="fc-h1">{{ page.title }}</h1>
      <p class="fc-sub">{{ page.intro }}</p>
    </div>

    <div class="fc-alert fc-alert--warning" role="note">
      <Info :size="18" aria-hidden="true" />
      <p>Demo content. Replace with FinConnect's approved text before launch.</p>
    </div>

    <ol class="info-sections">
      <li v-for="section in page.sections" :key="section.heading" class="info-section">
        <h2 class="fc-h2">{{ section.heading }}</h2>
        <p>{{ section.body }}</p>
      </li>
    </ol>
  </PortalLayout>
</template>

<style scoped>
.info-link {
  color: var(--fc-ink-2);
  text-decoration: none;
  cursor: pointer;
}

.info-link:hover {
  background: var(--fc-page);
}

.info-sections {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.info-section {
  padding: 20px 0;
  border-top: 1px solid var(--fc-line-soft);
}

.info-section:first-child {
  padding-top: 0;
  border-top: 0;
}

.info-section p {
  max-width: 68ch;
  margin: 8px 0 0;
  color: var(--fc-ink-2);
  font-size: 15px;
  line-height: 1.65;
}
</style>
