<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import {
  Check,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
} from '@lucide/vue'

import AuthShell from '@/components/AuthShell.vue'
import { getApiErrorMessage, requestPasswordReset } from '@/services/api'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const emailInput = ref(null)
const email = ref('')
const loading = ref(false)
const sent = ref(false)
const shaking = ref(false)

const errorMessage = ref('')
const emailError = ref('')
const serverMessage = ref('')

const journey = computed(() => [
  {
    key: 'email',
    label: 'Enter your email',
    state: sent.value ? 'done' : 'current',
  },
  {
    key: 'link',
    label: 'Follow the reset link',
    state: sent.value ? 'current' : 'upcoming',
  },
])

function clearMessages() {
  errorMessage.value = ''
  serverMessage.value = ''
}

function shake() {
  shaking.value = false
  requestAnimationFrame(() => {
    shaking.value = true
  })
}

function describeError(error) {
  const status = error.response?.status

  if (!error.response) {
    return getApiErrorMessage(
      error,
      'We could not reach FinConnect. Check your internet connection and try again.'
    )
  }

  if (status === 403) {
    return 'Your session could not be verified. Please refresh the page and try again.'
  }

  if (status === 429) {
    return getApiErrorMessage(
      error,
      'Too many password-reset attempts. Please wait a few minutes and try again.'
    )
  }

  if (status >= 500) {
    return getApiErrorMessage(error, 'Something went wrong on our side. Please try again in a moment.')
  }

  return getApiErrorMessage(error, 'Unable to send a password reset link. Please try again.')
}

function validateEmail() {
  const value = email.value.trim()
  emailError.value = ''

  if (!value) {
    emailError.value = 'Enter your registered email address.'
  } else if (value.length > 254 || !EMAIL_PATTERN.test(value)) {
    emailError.value = 'Enter a valid email address.'
  }

  if (emailError.value) {
    emailInput.value?.focus()
    shake()
    return false
  }

  return true
}

async function handleResetRequest() {
  if (loading.value || sent.value) return

  clearMessages()

  if (!validateEmail()) {
    return
  }

  loading.value = true

  try {
    const response = await requestPasswordReset({
      email: email.value.trim().toLowerCase(),
    })

    if (response?.success === false) {
      errorMessage.value = response.message || 'Unable to send a password reset link.'
      shake()
      return
    }

    serverMessage.value =
      response?.message ||
      'If an account exists for this email, password reset instructions have been sent.'
    sent.value = true
  } catch (error) {
    errorMessage.value = describeError(error)
    shake()
  } finally {
    loading.value = false
  }
}

async function resetForm() {
  if (loading.value) return

  sent.value = false
  clearMessages()
  emailError.value = ''
  await nextTick()
  emailInput.value?.focus()
}

onMounted(() => {
  emailInput.value?.focus()
})
</script>

<template>
  <AuthShell
    title="Get back into your account"
    description="Enter your email address and we will send a password reset link."
    card-width="520px"
  >
    <template #actions>
      <span class="fc-header__who">Remembered it?</span>
      <RouterLink to="/login" class="fc-btn fc-btn--secondary">Log in</RouterLink>
    </template>

    <template #panel>
      <div class="fc-pmeter">
        <span>Resetting the password for</span>
        <strong style="color: #FFFFFF; font-size: 15px; overflow-wrap: anywhere">{{ email.trim() || 'Your account' }}</strong>
      </div>
      <ol class="fc-pstep-list" aria-label="Progress">
        <li v-for="(item, index) in journey" :key="item.key">
          <div
            class="fc-pstep"
            :class="`is-${item.state}`"
            :aria-current="item.state === 'current' ? 'step' : undefined"
          >
            <span class="fc-pstep__dot">
              <Check v-if="item.state === 'done'" :size="15" :stroke-width="3" aria-hidden="true" />
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span class="fc-pstep__text">
              <span class="fc-pstep__title">{{ item.label }}</span>
            </span>
            <span class="sr-only">{{ item.state === 'done' ? '(completed)' : item.state === 'current' ? '(current)' : '' }}</span>
          </div>
        </li>
      </ol>

      <p class="fc-pnote">For your security, we show the same confirmation message whether an email is registered or not.</p>
    </template>

    <div class="fc-stack" :class="{ 'fc-shake': shaking }" @animationend.self="shaking = false">
      <div>
        <h1 class="fc-h1">{{ sent ? 'Check your email' : 'Reset your password' }}</h1>
        <p class="fc-sub">
          <template v-if="!sent">
            Enter the email address on your account to receive a password reset link.
          </template>
          <template v-else>
            Follow the link in the email we sent to <strong>{{ email.trim().toLowerCase() }}</strong> to set a new password.
          </template>
        </p>
      </div>

      <div v-if="errorMessage" class="fc-alert fc-alert--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ errorMessage }}</p>
      </div>

      <form v-if="!sent" class="fc-form fc-pane" novalidate :aria-busy="loading" @submit.prevent="handleResetRequest">
        <fieldset class="fc-fieldset" :disabled="loading">
          <legend class="sr-only">Reset your password</legend>

          <div class="fc-field">
            <label for="email" class="fc-label">Email address</label>
            <input
              id="email"
              ref="emailInput"
              v-model="email"
              class="fc-input"
              type="email"
              name="email"
              autocomplete="email"
              autocapitalize="none"
              spellcheck="false"
              maxlength="254"
              placeholder="john.doe@example.com"
              :aria-invalid="emailError ? 'true' : 'false'"
              :aria-describedby="emailError ? 'email-error' : undefined"
              @input="emailError = ''"
            />
            <p v-if="emailError" id="email-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ emailError }}
            </p>
          </div>

          <div class="fc-form-foot">
            <span class="fc-note">Reset instructions are emailed to your address</span>
            <div class="fc-row-wrap">
              <RouterLink to="/login" class="fc-btn fc-btn--secondary">Cancel</RouterLink>
              <button type="submit" class="fc-btn">
                <LoaderCircle v-if="loading" class="fc-spin" :size="18" aria-hidden="true" />
                {{ loading ? 'Sending…' : 'Send reset link' }}
              </button>
            </div>
          </div>
        </fieldset>
      </form>

      <div v-else class="fc-card fc-card--ok fc-stack-s fc-pane" role="status">
        <p class="fc-row-wrap fc-strong" style="margin: 0; color: var(--fc-green-ink)">
          <CircleCheck :size="20" aria-hidden="true" />{{ serverMessage }}
        </p>
        <div class="fc-row-wrap">
          <RouterLink to="/login" class="fc-btn">Back to log in</RouterLink>
          <button type="button" class="fc-btn fc-btn--secondary" @click="resetForm">Use another email</button>
        </div>
      </div>
    </div>
  </AuthShell>
</template>
