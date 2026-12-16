<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { CircleAlert, LoaderCircle } from '@lucide/vue'

import AuthShell from '@/components/AuthShell.vue'
import { PORTAL_CONSENT } from '@/config/consent'
import { getApiErrorMessage, signUp } from '@/services/api'

const router = useRouter()

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const form = reactive({
  firstName: '',
  lastName: '',
  email: '',
  mobile: '',
  consentAccepted: false,
})

const fieldErrors = reactive({})
const errorMessage = ref('')
const loading = ref(false)
const shaking = ref(false)

function normalizeIndianMobile(raw) {
  const digits = String(raw ?? '').replace(/[^\d]/g, '')
  if (/^\d{10}$/.test(digits)) return digits
  if (/^91\d{10}$/.test(digits)) return digits.slice(2)
  return ''
}

function clearFieldError(field) {
  if (fieldErrors[field]) {
    delete fieldErrors[field]
  }
}

function shake() {
  shaking.value = false
  requestAnimationFrame(() => {
    shaking.value = true
  })
}

function validate() {
  Object.keys(fieldErrors).forEach(key => delete fieldErrors[key])

  if (form.firstName.trim().length < 2) {
    fieldErrors.firstName = 'First name must contain at least 2 characters.'
  }
  if (!form.lastName.trim()) {
    fieldErrors.lastName = 'Enter your last name.'
  }
  const email = form.email.trim().toLowerCase()
  if (!email) {
    fieldErrors.email = 'Enter your email address.'
  } else if (!EMAIL_PATTERN.test(email)) {
    fieldErrors.email = 'Enter a valid email address, for example name@example.com.'
  }
  if (!normalizeIndianMobile(form.mobile)) {
    fieldErrors.mobile = 'Enter a valid 10-digit Indian mobile number.'
  }
  if (!form.consentAccepted) {
    fieldErrors.consent = 'Please accept the consent declaration to continue.'
  }

  return Object.keys(fieldErrors).length === 0
}

async function handleSignUp() {
  if (loading.value) return
  errorMessage.value = ''

  if (!validate()) {
    shake()
    return
  }

  const email = form.email.trim().toLowerCase()
  const mobile = normalizeIndianMobile(form.mobile)

  loading.value = true
  try {
    const response = await signUp({
      first_name: form.firstName.trim(),
      last_name: form.lastName.trim(),
      email,
      mobile,
      consent: {
        accepted: true,
        version: PORTAL_CONSENT.version,
      },
    })

    if (response?.status === 'verification_sent') {
      await router.push({
        name: 'CheckEmail',
        state: { email },
      })
      return
    }

    errorMessage.value = 'Registration could not be completed. Please try again.'
    shake()
  } catch (error) {
    errorMessage.value = getApiErrorMessage(
      error,
      'Registration failed. Please try again.'
    )
    shake()
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell
    title="Open your FinConnect account"
    description="Create your customer portal profile. You will set your password from the verification link we email you."
    card-width="560px"
  >
    <template #actions>
      <span class="fc-header__who">Already registered?</span>
      <RouterLink to="/login" class="fc-btn fc-btn--secondary">Log in</RouterLink>
    </template>

    <form
      class="fc-form"
      :class="{ 'fc-shake': shaking }"
      novalidate
      :aria-busy="loading"
      @submit.prevent="handleSignUp"
      @animationend.self="shaking = false"
    >
      <div>
        <h1 class="fc-h1">Create your account</h1>
        <p class="fc-sub">Enter your details below. We will email a link so you can set your password securely.</p>
      </div>

      <fieldset class="fc-fieldset" :disabled="loading">
        <legend class="sr-only">Customer account details</legend>

        <div class="fc-grid-2">
          <div class="fc-field">
            <label for="firstName" class="fc-label">First name<span class="fc-req" aria-hidden="true">*</span></label>
            <input
              id="firstName"
              v-model="form.firstName"
              class="fc-input"
              type="text"
              maxlength="50"
              autocomplete="given-name"
              placeholder="John"
              aria-required="true"
              :aria-invalid="fieldErrors.firstName ? 'true' : 'false'"
              :aria-describedby="fieldErrors.firstName ? 'firstName-error' : undefined"
              @input="clearFieldError('firstName')"
            />
            <p v-if="fieldErrors.firstName" id="firstName-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.firstName }}
            </p>
          </div>

          <div class="fc-field">
            <label for="lastName" class="fc-label">Last name<span class="fc-req" aria-hidden="true">*</span></label>
            <input
              id="lastName"
              v-model="form.lastName"
              class="fc-input"
              type="text"
              maxlength="50"
              autocomplete="family-name"
              placeholder="Doe"
              aria-required="true"
              :aria-invalid="fieldErrors.lastName ? 'true' : 'false'"
              :aria-describedby="fieldErrors.lastName ? 'lastName-error' : undefined"
              @input="clearFieldError('lastName')"
            />
            <p v-if="fieldErrors.lastName" id="lastName-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.lastName }}
            </p>
          </div>

          <div class="fc-field">
            <label for="email" class="fc-label">Email address<span class="fc-req" aria-hidden="true">*</span></label>
            <input
              id="email"
              v-model="form.email"
              class="fc-input"
              type="email"
              maxlength="254"
              autocomplete="email"
              autocapitalize="none"
              spellcheck="false"
              placeholder="john.doe@example.com"
              aria-required="true"
              :aria-invalid="fieldErrors.email ? 'true' : 'false'"
              :aria-describedby="fieldErrors.email ? 'email-error' : 'email-hint'"
              @input="clearFieldError('email')"
            />
            <p v-if="fieldErrors.email" id="email-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.email }}
            </p>
            <p v-else id="email-hint" class="fc-hint">We will send your set-password link here.</p>
          </div>

          <div class="fc-field">
            <label for="mobile" class="fc-label">Mobile number<span class="fc-req" aria-hidden="true">*</span></label>
            <input
              id="mobile"
              v-model="form.mobile"
              class="fc-input"
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              maxlength="14"
              placeholder="9876543210"
              aria-required="true"
              :aria-invalid="fieldErrors.mobile ? 'true' : 'false'"
              :aria-describedby="fieldErrors.mobile ? 'mobile-error' : 'mobile-hint'"
              @input="clearFieldError('mobile')"
            />
            <p v-if="fieldErrors.mobile" id="mobile-error" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.mobile }}
            </p>
            <p v-else id="mobile-hint" class="fc-hint">10-digit Indian mobile number (+91 optional).</p>
          </div>
        </div>

        <div class="fc-field">
          <label class="fc-check">
            <input
              v-model="form.consentAccepted"
              type="checkbox"
              :aria-invalid="fieldErrors.consent ? 'true' : 'false'"
              @change="clearFieldError('consent')"
            />
            <span>{{ PORTAL_CONSENT.signUpText }}</span>
          </label>
          <p v-if="fieldErrors.consent" id="consent-error" class="fc-error">
            <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.consent }}
          </p>
        </div>
      </fieldset>

      <div v-if="errorMessage" class="fc-alert fc-alert--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ errorMessage }}</p>
      </div>

      <p class="fc-note">
        By creating an account you agree to the
        <RouterLink to="/terms" target="_blank">Terms of Service</RouterLink>
        and
        <RouterLink to="/privacy" target="_blank">Privacy Policy</RouterLink>.
      </p>

      <div class="fc-form-foot">
        <span class="fc-note">No password needed now</span>
        <button type="submit" class="fc-btn" :disabled="loading">
          <LoaderCircle v-if="loading" class="fc-spin" :size="18" aria-hidden="true" />
          {{ loading ? 'Sending link…' : 'Create account' }}
        </button>
      </div>
    </form>
  </AuthShell>
</template>
