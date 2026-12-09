<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import {
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
} from '@lucide/vue'

import AuthShell from '@/components/AuthShell.vue'
import { loginCustomer } from '@/services/api'

const router = useRouter()

// The backend session cookie has a fixed lifetime, so "Remember me"
// only remembers the email/username on this device. The password is
// never stored by the browser app.
const REMEMBER_KEY = 'finconnect.rememberedIdentifier'
const REDIRECT_DELAY_MS = 700

const identifierInput = ref(null)
const passwordInput = ref(null)

const identifier = ref('')
const password = ref('')
const showPassword = ref(false)
const rememberMe = ref(false)

const loading = ref(false)
const redirecting = ref(false)
const shaking = ref(false)

const errorMessage = ref('')
const successMessage = ref('')
const infoMessage = ref('')

const fieldErrors = reactive({
  identifier: '',
  password: '',
})


function readRememberedIdentifier() {
  try {
    return localStorage.getItem(REMEMBER_KEY) || ''
  } catch {
    return ''
  }
}

function saveRememberedIdentifier(value) {
  try {
    if (value) {
      localStorage.setItem(REMEMBER_KEY, value)
    } else {
      localStorage.removeItem(REMEMBER_KEY)
    }
  } catch {
    // Storage can be unavailable (e.g. private mode); login still works.
  }
}

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
  infoMessage.value = ''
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

function validate() {
  const value = identifier.value.trim()

  fieldErrors.identifier = ''
  fieldErrors.password = ''

  if (!value) {
    fieldErrors.identifier = 'Enter your email address or username.'
  } else if (value.length < 3 || value.length > 254) {
    fieldErrors.identifier = 'Enter a valid email address or username.'
  }

  if (!password.value) {
    fieldErrors.password = 'Enter your password.'
  } else if (password.value.length > 128) {
    fieldErrors.password = 'Password must be 128 characters or fewer.'
  }

  if (fieldErrors.identifier) {
    identifierInput.value?.focus()
    return false
  }

  if (fieldErrors.password) {
    passwordInput.value?.focus()
    return false
  }

  return true
}

function describeLoginError(error) {
  const status = error.response?.status
  const message = error.response?.data?.message

  if (!error.response) {
    return 'We could not reach FinConnect. Check your internet connection and try again.'
  }

  if (status === 403) {
    // CSRF token rejected, usually because the session expired.
    return 'Your session has expired. Please refresh the page and try again.'
  }

  if (status === 429) {
    return message || 'Too many login attempts. Please wait a few minutes and try again.'
  }

  return message || 'Login failed. Please check your details and try again.'
}

async function handleLogin() {
  if (loading.value || redirecting.value) return

  clearMessages()

  if (!validate()) {
    shake()
    return
  }

  loading.value = true

  try {
    const response = await loginCustomer({
      identifier: identifier.value.trim(),
      password: password.value,
    })

    if (response.success) {
      saveRememberedIdentifier(rememberMe.value ? identifier.value.trim() : '')

      successMessage.value = response.message || 'Login successful.'
      password.value = ''
      redirecting.value = true

      // The session cookie is managed by the backend.
      setTimeout(() => {
        router.push('/dashboard')
      }, REDIRECT_DELAY_MS)
    } else {
      errorMessage.value = response.message || 'Unable to log in.'
      shake()
    }
  } catch (error) {
    errorMessage.value = describeLoginError(error)
    shake()

    if (error.response?.status === 401) {
      password.value = ''
      // Re-enable the fieldset first so the password field can take focus.
      loading.value = false
      await nextTick()
      passwordInput.value?.focus()
    }
  } finally {
    loading.value = false
  }
}

function goToForgotPassword() {
  clearMessages()

  // Only navigate when a password-reset page is registered; otherwise
  // the catch-all route would silently send the customer to /register.
  const hasResetPage = router
    .getRoutes()
    .some(route => route.path === '/forgot-password')

  if (hasResetPage) {
    router.push('/forgot-password')
  } else {
    infoMessage.value =
      'Online password reset is not available yet. Please contact FinConnect support to regain access to your account.'
  }
}

onMounted(() => {
  const remembered = readRememberedIdentifier()

  if (remembered) {
    identifier.value = remembered
    rememberMe.value = true
    passwordInput.value?.focus()
  } else {
    identifierInput.value?.focus()
  }
})
</script>

<template>
  <AuthShell
    title="Your loans and finance partners, in one place."
    description="Log in to see your account, estimate EMIs for any loan type and keep your details up to date."
    card-width="460px"
  >
    <template #actions>
      <span class="fc-header__who">New to FinConnect?</span>
      <RouterLink to="/register" class="fc-btn fc-btn--secondary">Create an account</RouterLink>
    </template>

    <div class="fc-stack" :class="{ 'fc-shake': shaking }" @animationend.self="shaking = false">
      <div>
        <h1 class="fc-h1">Log in to FinConnect</h1>
        <p class="fc-sub">
          See your account, estimate loan EMIs and keep your details up to date.
        </p>
      </div>

      <form class="fc-form" novalidate :aria-busy="loading" @submit.prevent="handleLogin">
        <fieldset class="fc-fieldset" :disabled="loading || redirecting">
          <legend class="sr-only">Account login</legend>

          <div v-if="errorMessage" class="fc-alert fc-alert--error" role="alert">
            <CircleAlert :size="18" aria-hidden="true" />
            <div>
              <p class="fc-alert__title">You're not logged in yet</p>
              <p>{{ errorMessage }}</p>
            </div>
          </div>

          <div v-else-if="successMessage" class="fc-alert fc-alert--success" role="status">
            <CircleCheck :size="18" aria-hidden="true" />
            <div>
              <p class="fc-alert__title">{{ successMessage }}</p>
              <p>Opening your dashboard&hellip;</p>
            </div>
          </div>

          <div v-else-if="infoMessage" class="fc-alert fc-alert--info" role="status">
            <Info :size="18" aria-hidden="true" />
            <p>{{ infoMessage }}</p>
          </div>

          <div class="fc-field">
            <label for="identifier" class="fc-label">Email address or username</label>
            <input
              id="identifier"
              ref="identifierInput"
              v-model="identifier"
              class="fc-input"
              type="text"
              name="identifier"
              autocomplete="username"
              autocapitalize="none"
              spellcheck="false"
              maxlength="254"
              placeholder="name@example.com"
              :aria-invalid="fieldErrors.identifier ? 'true' : 'false'"
              :aria-describedby="fieldErrors.identifier ? 'identifier-error' : undefined"
              @input="clearFieldError('identifier')"
            />
            <p v-if="fieldErrors.identifier" id="identifier-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.identifier }}
            </p>
          </div>

          <div class="fc-field">
            <div class="fc-label-row">
              <label for="password" class="fc-label">Password</label>
              <button type="button" class="fc-link" @click="goToForgotPassword">
                Forgot password?
              </button>
            </div>
            <div class="fc-input-wrap">
              <input
                id="password"
                ref="passwordInput"
                v-model="password"
                class="fc-input"
                :type="showPassword ? 'text' : 'password'"
                name="password"
                autocomplete="current-password"
                maxlength="128"
                placeholder="Your password"
                :aria-invalid="fieldErrors.password ? 'true' : 'false'"
                :aria-describedby="fieldErrors.password ? 'password-error' : undefined"
                @input="clearFieldError('password')"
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
            <p v-if="fieldErrors.password" id="password-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.password }}
            </p>
          </div>

          <label class="fc-check">
            <input v-model="rememberMe" type="checkbox" name="remember" />
            <span>Remember my email or username on this device</span>
          </label>

          <button type="submit" class="fc-btn fc-btn--block">
            <template v-if="loading">
              <LoaderCircle class="fc-spin" :size="18" aria-hidden="true" />
              Logging in&hellip;
            </template>
            <template v-else-if="redirecting">
              <CircleCheck :size="18" aria-hidden="true" />
              Logged in
            </template>
            <template v-else>Log in</template>
          </button>
        </fieldset>
      </form>

      <div class="fc-card fc-split">
        <span class="fc-strong" style="font-size: 14px">New to FinConnect?</span>
        <RouterLink to="/register" class="fc-btn fc-btn--secondary">Create an account</RouterLink>
      </div>

      <p class="fc-note">
        Your session ends automatically after a period of inactivity. We never store your password in this browser.
      </p>
    </div>
  </AuthShell>
</template>
