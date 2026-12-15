<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Check,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  TriangleAlert,
} from '@lucide/vue'

import AuthShell from '@/components/AuthShell.vue'
import OtpInput from '@/components/auth/OtpInput.vue'
import { getApiErrorMessage, resendRegistrationOtp, verifyRegistrationOtp } from '@/services/api'

const route = useRoute()
const router = useRouter()

const REDIRECT_DELAY_MS = 1800

const customerId = Number(route.query.customerId)
const otp = ref('')
const otpField = ref(null)
const loading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const resendMessage = ref('')
const resendLoading = ref(false)
const registrationEmail = ref(sessionStorage.getItem('finconnect-registration-email') || '')
const shaking = ref(false)

let redirectTimer = null

const validCustomerId = computed(() =>
  Number.isInteger(customerId) && customerId > 0
)

const journey = computed(() => [
  { key: 'registered', label: 'Create your account', state: 'done' },
  { key: 'verify', label: 'Verify your email', state: successMessage.value ? 'done' : 'current' },
  { key: 'login', label: 'Log in', state: successMessage.value ? 'current' : 'upcoming' },
])

function shake() {
  shaking.value = false
  requestAnimationFrame(() => {
    shaking.value = true
  })
}

async function handleVerification() {
  if (loading.value || successMessage.value) return

  errorMessage.value = ''
  successMessage.value = ''

  if (!validCustomerId.value) {
    errorMessage.value = 'Invalid registration session. Please register again.'
    shake()
    return
  }

  if (!/^\d{6}$/.test(otp.value)) {
    errorMessage.value = 'Please enter a valid six-digit OTP.'
    shake()
    otpField.value?.focus()
    return
  }

  loading.value = true

  try {
    const response = await verifyRegistrationOtp({
      customerId,
      otp: otp.value,
    })

    if (response.success) {
      successMessage.value =
        response.message || 'Your email has been verified successfully.'

      redirectTimer = setTimeout(() => {
        router.push('/login')
      }, REDIRECT_DELAY_MS)
    }
  } catch (error) {
    errorMessage.value = getApiErrorMessage(
      error,
      'OTP verification failed. Please try again.'
    )
    otp.value = ''
    shake()
  } finally {
    loading.value = false
  }

  if (errorMessage.value) {
    otpField.value?.focus()
  }
}

async function handleResend() {
  if (resendLoading.value || !validCustomerId.value) return
  errorMessage.value = ''
  resendMessage.value = ''
  resendLoading.value = true
  try {
    const response = await resendRegistrationOtp({
      customerId,
      email: registrationEmail.value.trim(),
    })
    resendMessage.value = response.message || 'A new code was sent to your email.'
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Unable to resend the verification email.')
  } finally {
    resendLoading.value = false
  }
}

// Typing a new code clears the previous error.
watch(otp, value => {
  if (value) errorMessage.value = ''
})

onMounted(() => {
  if (validCustomerId.value) {
    otpField.value?.focus()
  }
})

onBeforeUnmount(() => clearTimeout(redirectTimer))
</script>

<template>
  <AuthShell
    title="Almost done. Verify your email."
    description="Enter the latest code for your registration email, or resend it if it has not arrived."
    card-width="520px"
  >
    <template #actions>
      <span class="fc-header__who">Already verified?</span>
      <RouterLink to="/login" class="fc-btn fc-btn--secondary">Log in</RouterLink>
    </template>

    <template #panel>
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

      <p class="fc-pnote">Codes expire after a few minutes. If yours has expired, register again to get a new one.</p>
    </template>

    <div class="fc-stack" :class="{ 'fc-shake': shaking }" @animationend.self="shaking = false">
      <div>
        <h1 class="fc-h1">Verify your email</h1>
        <p class="fc-sub">
          Enter the latest six-digit code for your registration email. Check spam too; if no code arrived, choose Resend code below.
        </p>
      </div>

      <form class="fc-form" novalidate :aria-busy="loading" @submit.prevent="handleVerification">
        <div v-if="!validCustomerId" class="fc-alert fc-alert--warning" role="alert">
          <TriangleAlert :size="18" aria-hidden="true" />
          <div>
            <p class="fc-alert__title">We can't find your registration</p>
            <p>
              This page needs the link from the registration form.
              <RouterLink to="/register">Register again</RouterLink>
              or <RouterLink to="/login">log in</RouterLink> if you have already verified.
            </p>
          </div>
        </div>

        <div v-if="errorMessage" class="fc-alert fc-alert--error" role="alert">
          <CircleAlert :size="18" aria-hidden="true" />
          <p>{{ errorMessage }}</p>
        </div>

        <div v-if="resendMessage" class="fc-alert fc-alert--success" role="status">
          <CircleCheck :size="18" aria-hidden="true" /><p>{{ resendMessage }}</p>
        </div>

        <div v-if="successMessage" class="fc-alert fc-alert--success" role="status">
          <CircleCheck :size="18" aria-hidden="true" />
          <div>
            <p class="fc-alert__title">{{ successMessage }}</p>
            <p>Opening the login page&hellip;</p>
          </div>
        </div>

        <div class="fc-field">
          <label for="registration-email" class="fc-label">Registration email</label>
          <input id="registration-email" v-model="registrationEmail" class="fc-input" type="email" autocomplete="email" required :disabled="loading || resendLoading || Boolean(successMessage)">
        </div>

        <div class="fc-field">
          <label for="otp" class="fc-label">Verification code</label>
          <OtpInput
            ref="otpField"
            v-model="otp"
            id-prefix="otp"
            :invalid="Boolean(errorMessage)"
            :disabled="loading || !validCustomerId || Boolean(successMessage)"
            @complete="handleVerification"
          />
          <p class="fc-hint">Paste the whole code into the first box if you copied it.</p>
        </div>

        <div class="fc-form-foot">
          <RouterLink to="/register" class="fc-link">Start a new registration</RouterLink>
          <button type="button" class="fc-btn fc-btn--secondary" :disabled="loading || resendLoading || Boolean(successMessage)" @click="handleResend">
            <template v-if="resendLoading">Sending&hellip;</template>
            <template v-else>Resend code</template>
          </button>
          <button
            type="submit"
            class="fc-btn"
            :disabled="loading || Boolean(successMessage)"
          >
            <template v-if="loading">
              <LoaderCircle class="fc-spin" :size="18" aria-hidden="true" />
              Verifying&hellip;
            </template>
            <template v-else-if="successMessage">
              <CircleCheck :size="18" aria-hidden="true" />
              Email verified
            </template>
            <template v-else>Verify email</template>
          </button>
        </div>
      </form>
    </div>
  </AuthShell>
</template>
