<script setup>
import { computed } from 'vue'
import { MailCheck, ArrowRight } from '@lucide/vue'
import AuthShell from '@/components/AuthShell.vue'

const registeredEmail = computed(() => {
  const raw = typeof window !== 'undefined' ? window.history.state?.email : ''
  return typeof raw === 'string' ? raw.trim() : ''
})
</script>

<template>
  <AuthShell
    title="Check your email."
    description="Open the verification link we emailed to set your password and activate your FinConnect account."
    card-width="500px"
  >
    <template #actions>
      <span class="fc-header__who">Already set your password?</span>
      <RouterLink to="/login" class="fc-btn fc-btn--secondary">Log in</RouterLink>
    </template>

    <div class="fc-stack">
      <div>
        <h1 class="fc-h1">Check your email</h1>
        <p class="fc-sub">
          <template v-if="registeredEmail">
            We sent a verification link to <strong>{{ registeredEmail }}</strong>.
          </template>
          <template v-else>
            We sent a verification link to your email address.
          </template>
          The link lets you set your password before you sign in.
        </p>
      </div>

      <div class="fc-card fc-card--soft fc-stack-s">
        <p class="fc-row-wrap fc-strong" style="margin: 0">
          <MailCheck :size="20" aria-hidden="true" />
          What happens next
        </p>
        <p class="fc-note" style="margin: 0">
          Open the link in your inbox (or spam folder) and choose a password. Once your password is set, return to FinConnect and log in.
        </p>
        <p class="fc-note" style="margin: 0">
          The link expires after 20 minutes. If it has expired, sign up again with your details to receive a new verification email.
        </p>
      </div>

      <div class="fc-row-wrap">
        <RouterLink to="/login" class="fc-btn">
          Go to log in
          <ArrowRight :size="17" aria-hidden="true" />
        </RouterLink>
        <RouterLink to="/register" class="fc-btn fc-btn--secondary">Back to sign up</RouterLink>
      </div>
    </div>
  </AuthShell>
</template>
