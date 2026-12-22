<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import {
  Check,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
} from '@lucide/vue'

import AuthShell from '@/components/AuthShell.vue'
import OtpInput from '@/components/auth/OtpInput.vue'
import PasswordStrength from '@/components/auth/PasswordStrength.vue'
import {
  getApiErrorMessage,
  requestPasswordReset,
  verifyPasswordResetOtp,
  resetPassword,
} from '@/services/api'
import { takePasswordResetHandoff } from '@/services/passwordResetHandoff'
import { validatePasswordStrength } from '@/services/passwordValidation'

const router = useRouter()

const RESEND_COOLDOWN_SECONDS = 60
const REDIRECT_DELAY_MS = 2500
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const steps = [
  { key: 'email', title: 'Find your account' },
  { key: 'otp', title: 'Enter the emailed code' },
  { key: 'password', title: 'Choose a new password' },
]

// Set when a signed-in customer arrives from the dashboard with a code already sent.
const handoff = takePasswordResetHandoff()
const signedIn = Boolean(handoff)

// 'email' -> 'otp' -> 'password' -> 'done'
const step = ref(handoff ? 'otp' : 'email')

const emailInput = ref(null)
const otpInput = ref(null)
const passwordInput = ref(null)

const email = ref(handoff?.email ?? '')
const otp = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)

const loading = ref(false)
const resending = ref(false)
const resendSeconds = ref(handoff ? RESEND_COOLDOWN_SECONDS : 0)
const shaking = ref(false)

const errorMessage = ref('')
const infoMessage = ref(handoff?.message ?? '')
const successMessage = ref('')

const fieldErrors = reactive({
  email: '',
  otp: '',
  newPassword: '',
  confirmPassword: '',
})

let resendTimer = null
let redirectTimer = null

const currentStepIndex = computed(() => {
  const index = steps.findIndex(item => item.key === step.value)
  return index === -1 ? steps.length : index
})

const journey = computed(() => [
  ...steps.map((item, index) => ({
    key: item.key,
    label: item.title,
    state: index < currentStepIndex.value ? 'done' : index === currentStepIndex.value ? 'current' : 'upcoming',
  })),
  {
    key: 'login',
    label: signedIn ? 'Back to your dashboard' : 'Log in again',
    state: step.value === 'done' ? 'current' : 'upcoming',
  },
])

const busy = computed(() => loading.value || resending.value || step.value === 'done')

const passwordsMatch = computed(() =>
  Boolean(confirmPassword.value) && newPassword.value === confirmPassword.value
)

/* ------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------ */

function clearMessages() {
  errorMessage.value = ''
  infoMessage.value = ''
  successMessage.value = ''
}

function clearFieldError(field) {
  fieldErrors[field] = ''
}

function shake() {
  shaking.value = false
  requestAnimationFrame(() => {
    shaking.value = true
  })
}

function describeError(error, fallback) {
  const status = error.response?.status

  if (!error.response) {
    return getApiErrorMessage(
      error,
      'We could not reach FinConnect. Check your internet connection and try again.'
    )
  }

  if (status === 403) {
    // CSRF token rejected, usually because the session expired.
    return 'Your session has expired. Please refresh the page and try again.'
  }

  if (status === 429) {
    return getApiErrorMessage(
      error,
      'Too many password-reset attempts. Please wait a few minutes and try again.'
    )
  }

  if (status >= 500) {
    return 'Something went wrong on our side. Please try again in a moment.'
  }

  return getApiErrorMessage(error, fallback)
}

async function focusField(fieldRef) {
  await nextTick()
  fieldRef.value?.focus()
}

function startResendCooldown() {
  clearInterval(resendTimer)
  resendSeconds.value = RESEND_COOLDOWN_SECONDS

  resendTimer = setInterval(() => {
    resendSeconds.value -= 1

    if (resendSeconds.value <= 0) {
      clearInterval(resendTimer)
      resendTimer = null
      resendSeconds.value = 0
    }
  }, 1000)
}

// Typing a new code clears the previous error.
watch(otp, value => {
  if (value) clearFieldError('otp')
})

/* ------------------------------------------------------------------
 * Step 1: request a code
 * ------------------------------------------------------------------ */

function validateEmail() {
  const value = email.value.trim()
  fieldErrors.email = ''

  if (!value) {
    fieldErrors.email = 'Enter your registered email address.'
  } else if (value.length > 254 || !EMAIL_PATTERN.test(value)) {
    fieldErrors.email = 'Enter a valid email address.'
  }

  if (fieldErrors.email) {
    emailInput.value?.focus()
    shake()
    return false
  }

  return true
}

async function sendCode({ isResend = false } = {}) {
  const response = await requestPasswordReset({
    email: email.value.trim().toLowerCase(),
  })

  if (!response.success) {
    throw Object.assign(new Error(response.message), { handled: true })
  }

  startResendCooldown()

  infoMessage.value = isResend
    ? 'A new code has been requested. Any earlier code no longer works.'
    : response.message ||
      'If an eligible account exists, a verification code will be sent to its registered email address.'
}

async function handleRequestCode() {
  if (busy.value) return

  clearMessages()

  if (!validateEmail()) return

  loading.value = true

  try {
    await sendCode()
    otp.value = ''
    step.value = 'otp'
    loading.value = false
    await focusField(otpInput)
  } catch (error) {
    errorMessage.value = error.handled
      ? error.message || 'Unable to send a verification code.'
      : describeError(error, 'Unable to send a verification code. Please try again.')
    shake()
  } finally {
    loading.value = false
  }
}

async function handleResendCode() {
  if (busy.value || resendSeconds.value > 0) return

  clearMessages()
  resending.value = true

  try {
    await sendCode({ isResend: true })
    otp.value = ''
    fieldErrors.otp = ''
  } catch (error) {
    errorMessage.value = error.handled
      ? error.message || 'Unable to resend the code.'
      : describeError(error, 'Unable to resend the code. Please try again.')
  } finally {
    resending.value = false
    await focusField(otpInput)
  }
}

/* ------------------------------------------------------------------
 * Step 2: verify the code
 * ------------------------------------------------------------------ */

function validateOtp() {
  fieldErrors.otp = ''

  if (!otp.value) {
    fieldErrors.otp = 'Enter the 6-digit code from your email.'
  } else if (!/^\d{6}$/.test(otp.value)) {
    fieldErrors.otp = 'The code must be exactly 6 digits.'
  }

  if (fieldErrors.otp) {
    otpInput.value?.focus()
    shake()
    return false
  }

  return true
}

async function handleVerifyOtp() {
  if (busy.value) return

  clearMessages()

  if (!validateOtp()) return

  loading.value = true

  try {
    const response = await verifyPasswordResetOtp({
      email: email.value.trim().toLowerCase(),
      otp: otp.value,
    })

    if (!response.success) {
      fieldErrors.otp = response.message || 'Invalid or expired verification code.'
      shake()
      return
    }

    otp.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    successMessage.value = response.message || 'Verification successful.'
    step.value = 'password'
    loading.value = false
    await focusField(passwordInput)
  } catch (error) {
    if (error.response?.status === 400) {
      fieldErrors.otp = getApiErrorMessage(
        error,
        'Invalid or expired verification code.'
      )
      otp.value = ''
      loading.value = false
      shake()
      await focusField(otpInput)
    } else {
      errorMessage.value = describeError(error, 'Unable to verify the code. Please try again.')
      shake()
    }
  } finally {
    loading.value = false
  }
}

/* ------------------------------------------------------------------
 * Step 3: set the new password
 * ------------------------------------------------------------------ */

function validatePassword() {
  fieldErrors.newPassword = ''
  fieldErrors.confirmPassword = ''

  const passwordError = validatePasswordStrength(newPassword.value, {
    emptyMessage: 'Enter a new password.',
  })
  if (passwordError) {
    fieldErrors.newPassword = passwordError
  }

  if (!confirmPassword.value) {
    fieldErrors.confirmPassword = 'Re-enter your new password.'
  } else if (newPassword.value !== confirmPassword.value) {
    fieldErrors.confirmPassword = 'Passwords do not match.'
  }

  if (fieldErrors.newPassword) {
    passwordInput.value?.focus()
    shake()
    return false
  }

  if (fieldErrors.confirmPassword) {
    document.getElementById('confirm-password')?.focus()
    shake()
    return false
  }

  return true
}

async function returnToOtpStep(message) {
  newPassword.value = ''
  confirmPassword.value = ''
  otp.value = ''
  step.value = 'otp'
  errorMessage.value = message
  loading.value = false
  await focusField(otpInput)
}

async function handleResetPassword() {
  if (busy.value) return

  clearMessages()

  if (!validatePassword()) return

  loading.value = true

  try {
    const response = await resetPassword({ newPassword: newPassword.value })

    if (!response.success) {
      errorMessage.value = response.message || 'Unable to reset your password.'
      return
    }

    newPassword.value = ''
    confirmPassword.value = ''
    clearInterval(resendTimer)
    resendSeconds.value = 0

    successMessage.value =
      response.message || 'Password changed successfully. Please log in using your new password.'
    step.value = 'done'

    redirectTimer = setTimeout(finish, REDIRECT_DELAY_MS)
  } catch (error) {
    const status = error.response?.status

    if (status === 401 || status === 400) {
      // The reset grant is missing, expired or already used.
      await returnToOtpStep(
        (status === 401
          ? error.response.data?.message
          : 'Your verification has expired.') +
          ' Request a new code if the previous one has expired.'
      )
    } else {
      errorMessage.value = describeError(error, 'Unable to reset your password. Please try again.')
    }
  } finally {
    loading.value = false
  }
}

/* ------------------------------------------------------------------
 * Navigation
 * ------------------------------------------------------------------ */

async function changeEmail() {
  if (busy.value) return

  clearMessages()
  otp.value = ''
  fieldErrors.otp = ''
  step.value = 'email'
  await focusField(emailInput)
}

// Signed-in customers go to the dashboard; if the reset ended their session, its guard asks them to log in.
function finish() {
  clearTimeout(redirectTimer)
  redirectTimer = null
  router.replace({ name: signedIn ? 'CustomerDashboard' : 'Login' })
}

onMounted(() => {
  if (signedIn) {
    startResendCooldown()
    otpInput.value?.focus()
  } else {
    emailInput.value?.focus()
  }
})

onBeforeUnmount(() => {
  clearInterval(resendTimer)
  clearTimeout(redirectTimer)
})
</script>

<template>
  <AuthShell
    title="Get back into your account"
    description="We email you a one-time code, then you choose a new password."
    card-width="520px"
  >
    <template #actions>
      <RouterLink v-if="signedIn" to="/dashboard" class="fc-btn fc-btn--secondary">Back to my dashboard</RouterLink>
      <template v-else>
        <span class="fc-header__who">Remembered it?</span>
        <RouterLink to="/login" class="fc-btn fc-btn--secondary">Log in</RouterLink>
      </template>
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

      <p class="fc-pnote">For your security, we never say whether an email address is registered.</p>
    </template>

    <div class="fc-stack" :class="{ 'fc-shake': shaking }" @animationend.self="shaking = false">
      <div>
        <h1 class="fc-h1">
          <template v-if="step === 'email'">Reset your password</template>
          <template v-else-if="step === 'otp'">Enter the code we emailed you</template>
          <template v-else-if="step === 'password'">Choose a new password</template>
          <template v-else>Your password is updated</template>
        </h1>
        <p class="fc-sub">
          <template v-if="step === 'email'">
            Enter the email address on your account. We'll send a six-digit code to it.
          </template>
          <template v-else-if="step === 'otp'">
            We sent it to <strong>{{ email.trim() }}</strong>. The code expires in 5 minutes.
          </template>
          <template v-else-if="step === 'password'">
            Use at least 12 characters with at least three of uppercase, lowercase, numbers and symbols, without repeating patterns.
          </template>
          <template v-else>{{ signedIn ? 'Use your new password the next time you log in.' : 'You can now log in with your new password.' }}</template>
        </p>
      </div>

      <div v-if="errorMessage" class="fc-alert fc-alert--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ errorMessage }}</p>
      </div>

      <div v-else-if="successMessage && step !== 'done'" class="fc-alert fc-alert--success" role="status">
        <CircleCheck :size="18" aria-hidden="true" />
        <p>{{ successMessage }}</p>
      </div>

      <div v-else-if="infoMessage" class="fc-alert fc-alert--info" role="status">
        <Info :size="18" aria-hidden="true" />
        <p>{{ infoMessage }}</p>
      </div>

      <!-- Step 1: email -->
      <form v-if="step === 'email'" class="fc-form fc-pane" novalidate :aria-busy="loading" @submit.prevent="handleRequestCode">
        <fieldset class="fc-fieldset" :disabled="busy">
          <legend class="sr-only">Find your account</legend>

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
              :aria-invalid="fieldErrors.email ? 'true' : 'false'"
              :aria-describedby="fieldErrors.email ? 'email-error' : undefined"
              @input="clearFieldError('email')"
            />
            <p v-if="fieldErrors.email" id="email-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.email }}
            </p>
          </div>

          <div class="fc-form-foot">
            <span class="fc-note">Step 1 of 3</span>
            <div class="fc-row-wrap">
              <RouterLink to="/login" class="fc-btn fc-btn--secondary">Cancel</RouterLink>
              <button type="submit" class="fc-btn">
                <LoaderCircle v-if="loading" class="fc-spin" :size="18" aria-hidden="true" />
                {{ loading ? 'Sending code…' : 'Send code' }}
              </button>
            </div>
          </div>
        </fieldset>
      </form>

      <!-- Step 2: OTP -->
      <form v-else-if="step === 'otp'" class="fc-form fc-pane" novalidate :aria-busy="loading" @submit.prevent="handleVerifyOtp">
        <fieldset class="fc-fieldset" :disabled="busy">
          <legend class="sr-only">Verify your email</legend>

          <div class="fc-field">
            <label for="otp" class="fc-label">Verification code</label>
            <OtpInput
              ref="otpInput"
              v-model="otp"
              id-prefix="otp"
              :invalid="Boolean(fieldErrors.otp)"
              :disabled="busy"
              :described-by="fieldErrors.otp ? 'otp-error otp-hint' : 'otp-hint'"
              @complete="handleVerifyOtp"
            />
            <p v-if="fieldErrors.otp" id="otp-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.otp }}
            </p>
            <p id="otp-hint" class="fc-hint">Can't find it? Check your spam folder or send a new code.</p>
          </div>

          <div class="fc-row-wrap">
            <button type="button" class="fc-link" @click="changeEmail">Use a different email</button>
            <span class="fc-note" aria-hidden="true">|</span>
            <button type="button" class="fc-link" :disabled="resendSeconds > 0" @click="handleResendCode">
              <LoaderCircle v-if="resending" class="fc-spin" :size="14" aria-hidden="true" />
              <template v-if="resending">Sending&hellip;</template>
              <template v-else-if="resendSeconds > 0">Send a new code in {{ resendSeconds }}s</template>
              <template v-else>Send a new code</template>
            </button>
          </div>

          <div class="fc-form-foot">
            <span class="fc-note">Step 2 of 3</span>
            <div class="fc-row-wrap">
              <button type="button" class="fc-btn fc-btn--secondary" @click="changeEmail">Back</button>
              <button type="submit" class="fc-btn">
                <LoaderCircle v-if="loading" class="fc-spin" :size="18" aria-hidden="true" />
                {{ loading ? 'Checking…' : 'Check code' }}
              </button>
            </div>
          </div>
        </fieldset>
      </form>

      <!-- Step 3: new password -->
      <form v-else-if="step === 'password'" class="fc-form fc-pane" novalidate :aria-busy="loading" @submit.prevent="handleResetPassword">
        <fieldset class="fc-fieldset" :disabled="busy">
          <legend class="sr-only">Set a new password</legend>

          <!-- Hidden username helps password managers update the right entry. -->
          <input
            class="sr-only"
            type="email"
            name="username"
            autocomplete="username"
            :value="email.trim()"
            tabindex="-1"
            aria-hidden="true"
            readonly
          />

          <div class="fc-grid-2">
            <div class="fc-field">
              <label for="new-password" class="fc-label">New password</label>
              <div class="fc-input-wrap">
                <input
                  id="new-password"
                  ref="passwordInput"
                  v-model="newPassword"
                  class="fc-input"
                  :type="showPassword ? 'text' : 'password'"
                  name="new-password"
                  autocomplete="new-password"
                  maxlength="128"
                  placeholder="At least 12 characters"
                  :aria-invalid="fieldErrors.newPassword ? 'true' : 'false'"
                  :aria-describedby="fieldErrors.newPassword ? 'new-password-error password-strength' : 'password-strength'"
                  @input="clearFieldError('newPassword')"
                />
                <button
                  type="button"
                  class="fc-input-action"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  :aria-pressed="showPassword"
                  @click="showPassword = !showPassword"
                >
                  <EyeOff v-if="showPassword" :size="18" aria-hidden="true" />
                  <Eye v-else :size="18" aria-hidden="true" />
                </button>
              </div>
              <p v-if="fieldErrors.newPassword" id="new-password-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.newPassword }}
              </p>
            </div>

            <div class="fc-field">
              <label for="confirm-password" class="fc-label">Confirm new password</label>
              <div class="fc-input-wrap">
                <input
                  id="confirm-password"
                  v-model="confirmPassword"
                  class="fc-input"
                  :type="showConfirmPassword ? 'text' : 'password'"
                  name="confirm-password"
                  autocomplete="new-password"
                  maxlength="128"
                  placeholder="Type it again"
                  :aria-invalid="fieldErrors.confirmPassword ? 'true' : 'false'"
                  :aria-describedby="fieldErrors.confirmPassword ? 'confirm-password-error' : undefined"
                  @input="clearFieldError('confirmPassword')"
                />
                <button
                  type="button"
                  class="fc-input-action"
                  :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
                  :aria-pressed="showConfirmPassword"
                  @click="showConfirmPassword = !showConfirmPassword"
                >
                  <EyeOff v-if="showConfirmPassword" :size="18" aria-hidden="true" />
                  <Eye v-else :size="18" aria-hidden="true" />
                </button>
              </div>
              <p v-if="fieldErrors.confirmPassword" id="confirm-password-error" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.confirmPassword }}
              </p>
              <p v-else-if="passwordsMatch" class="fc-ok">
                <CircleCheck :size="14" aria-hidden="true" />Passwords match.
              </p>
            </div>

            <PasswordStrength id="password-strength" class="fc-span-all" :password="newPassword" />
          </div>

          <div class="fc-form-foot">
            <span class="fc-note">Step 3 of 3</span>
            <button type="submit" class="fc-btn">
              <LoaderCircle v-if="loading" class="fc-spin" :size="18" aria-hidden="true" />
              {{ loading ? 'Saving…' : 'Save new password' }}
            </button>
          </div>
        </fieldset>
      </form>

      <!-- Done -->
      <div v-else class="fc-card fc-card--ok fc-stack-s fc-pane" role="status">
        <p class="fc-row-wrap fc-strong" style="margin: 0; color: var(--fc-green-ink)">
          <CircleCheck :size="20" aria-hidden="true" />{{ successMessage }}
        </p>
        <p class="fc-note">{{ signedIn ? 'Opening your dashboard…' : 'Opening the login page…' }}</p>
        <div>
          <button type="button" class="fc-btn" @click="finish">{{ signedIn ? 'Go to my dashboard' : 'Log in now' }}</button>
        </div>
      </div>
    </div>
  </AuthShell>
</template>
