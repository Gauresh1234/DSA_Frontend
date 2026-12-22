<script setup>
import { ref, reactive, computed, onMounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
} from 'libphonenumber-js'

import {
  Check,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  LoaderCircle,
  RefreshCw,
  TriangleAlert,
  UserRound,
} from '@lucide/vue'

import AuthShell from '@/components/AuthShell.vue'
import PasswordStrength from '@/components/auth/PasswordStrength.vue'
import {
  getApiErrorMessage,
  getSecurityQuestions,
  getCaptcha,
  registerCustomer,
} from '@/services/api'
import { getPasswordChecks, validatePasswordStrength } from '@/services/passwordValidation'

const router = useRouter()

/* ------------------------------------------------------------------
 * Wizard steps
 * ------------------------------------------------------------------ */

const SECURITY_FIELDS = [0, 1, 2].flatMap(index => [
  `securityAnswers.${index}.questionId`,
  `securityAnswers.${index}.answer`,
])

const STEPS = [
  {
    key: 'personal',
    title: 'Your details',
    short: 'Details',
    description: 'Tell us who you are and how to reach you.',
    tip: 'Use your name exactly as it appears on your KYC documents. We will send a verification code to your email address.',
    fields: ['firstName', 'lastName', 'email', 'phoneNumber'],
  },
  {
    key: 'credentials',
    title: 'Login credentials',
    short: 'Login',
    description: 'Choose how you will sign in to FinConnect.',
    tip: 'Pick a username you will remember. Use 12+ characters with at least three of uppercase, lowercase, numbers and symbols, without repeating patterns.',
    fields: ['username', 'password', 'confirmPassword'],
  },
  {
    key: 'recovery',
    title: 'Security questions',
    short: 'Recovery',
    description: 'Set three security questions only you can answer.',
    tip: 'Choose answers that are easy for you to remember but hard for others to guess. Answers are not case-sensitive.',
    fields: SECURITY_FIELDS,
  },
  {
    key: 'verify',
    title: 'Review and submit',
    short: 'Verify',
    description: 'Check your details and complete the security check.',
    tip: 'After you submit, we will email you a 6-digit code to activate your account.',
    fields: ['captchaAnswer'],
  },
]

const currentStep = ref(0)
const furthestStep = ref(0)
const step = computed(() => STEPS[currentStep.value])
const isLastStep = computed(() => currentStep.value === STEPS.length - 1)

/* ------------------------------------------------------------------
 * State
 * ------------------------------------------------------------------ */

const loading = ref(false)
const captchaLoading = ref(false)
const questionsLoading = ref(false)
const registrationComplete = ref(false)
const shaking = ref(false)

const showPassword = ref(false)
const showConfirmPassword = ref(false)

const errorMessage = ref('')
const successMessage = ref('')
const questionsError = ref('')
const questionsBackendUnavailable = ref(false)
const captchaError = ref('')
const captchaBackendUnavailable = ref(false)
const registeredCustomerId = ref(null)

const showPopup = ref(false)
const popupTitle = ref('')
const popupMessage = ref('')
const popupType = ref('info')
const popupActionButton = ref(null)

const securityQuestions = ref([])

const captchaId = ref('')
const captchaImage = ref('')

const form = reactive({
  firstName: '',
  lastName: '',
  email: '',
  username: '',
  password: '',
  confirmPassword: '',
  captchaAnswer: '',
  securityAnswers: [
    { questionId: '', answer: '' },
    { questionId: '', answer: '' },
    { questionId: '', answer: '' },
  ],
})

// Field-level validation messages, keyed by the same paths the
// backend uses in its `errors` array (e.g. "securityAnswers.0.answer").
const fieldErrors = reactive({})

const FIELD_ORDER = STEPS.flatMap(item => item.fields)

/* ------------------------------------------------------------------
 * Phone number (country-aware, converted to E.164 before submission)
 * ------------------------------------------------------------------ */

const selectedCountry = ref('IN')
const phoneNationalNumber = ref('')

const countryOptions = computed(() => {
  const displayNames = new Intl.DisplayNames(['en'], { type: 'region' })

  return getCountries()
    .map(code => ({
      code,
      name: displayNames.of(code) || code,
      dialCode: `+${getCountryCallingCode(code)}`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
})

const selectedCountryDetails = computed(() =>
  countryOptions.value.find(country => country.code === selectedCountry.value)
)

const formattedPhoneNumber = computed(() => {
  const value = phoneNationalNumber.value.trim()
  if (!value) return ''

  const parsed = parsePhoneNumberFromString(value, selectedCountry.value)
  return parsed?.number || ''
})

const displayPhoneNumber = computed(() => {
  const parsed = parsePhoneNumberFromString(phoneNationalNumber.value.trim(), selectedCountry.value)
  return parsed?.formatInternational() || phoneNationalNumber.value.trim()
})

function countryFlag(countryCode) {
  return countryCode
    .toUpperCase()
    .replace(/[A-Z]/g, character =>
      String.fromCodePoint(character.charCodeAt(0) + 127397)
    )
}

function validatePhoneNumber() {
  const value = phoneNationalNumber.value.trim()
  return Boolean(value && isValidPhoneNumber(value, selectedCountry.value))
}

const passwordsMatch = computed(() =>
  Boolean(form.confirmPassword) && form.password === form.confirmPassword
)

/* ------------------------------------------------------------------
 * Live completeness (drives the companion panel)
 * ------------------------------------------------------------------ */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const completedChecks = computed(() => [
  form.firstName.trim().length >= 2,
  form.lastName.trim().length >= 2,
  EMAIL_PATTERN.test(form.email.trim()),
  validatePhoneNumber(),
  /^[a-zA-Z0-9_]{4,30}$/.test(form.username.trim()),
  getPasswordChecks(form.password).valid,
  passwordsMatch.value,
  ...form.securityAnswers.flatMap(item => [Boolean(item.questionId), item.answer.trim().length >= 2]),
  Boolean(form.captchaAnswer.trim()),
])

const completion = computed(() => {
  const list = completedChecks.value
  return Math.round((list.filter(Boolean).length / list.length) * 100)
})

// A step is ticked only when all of its fields are valid, so jumping
// ahead in the wizard never marks unfinished steps as complete.
const stepComplete = computed(() => {
  const errors = validateForm()
  return STEPS.map((_, index) => Object.keys(errorsForStep(index, errors)).length === 0)
})

function stepStatus(index) {
  if (registrationComplete.value) return 'done'
  if (index === currentStep.value) return 'current'
  if (stepComplete.value[index] && index <= furthestStep.value) return 'done'
  return 'upcoming'
}

/* ------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------ */

function fieldId(key) {
  const match = key.match(/^securityAnswers\.(\d)\.(questionId|answer)$/)

  if (match) {
    return match[2] === 'questionId'
      ? `securityQuestion-${match[1]}`
      : `securityAnswer-${match[1]}`
  }

  return key
}

function errorId(key) {
  return `${fieldId(key)}-error`
}

function describedBy(key, hintId) {
  const ids = []
  if (hintId) ids.push(hintId)
  if (fieldErrors[key]) ids.push(errorId(key))
  return ids.length ? ids.join(' ') : undefined
}

function clearFieldError(key) {
  delete fieldErrors[key]
}

function replaceFieldErrors(errors) {
  Object.keys(fieldErrors).forEach(key => delete fieldErrors[key])
  Object.assign(fieldErrors, errors)
}

function stepIndexForField(key) {
  const index = STEPS.findIndex(item => item.fields.includes(key))
  return index === -1 ? STEPS.length - 1 : index
}

function shake() {
  shaking.value = false
  requestAnimationFrame(() => {
    shaking.value = true
  })
}

async function focusFirstError() {
  await nextTick()

  const firstKey = FIELD_ORDER.find(key => fieldErrors[key])
  if (!firstKey) return

  const element = document.getElementById(fieldId(firstKey))
  element?.focus()
  element?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

async function focusStepStart() {
  await nextTick()
  window.scrollTo({ top: 0, behavior: 'smooth' })
  document.getElementById(fieldId(step.value.fields[0]))?.focus({ preventScroll: true })
}

function goToLogin() {
  router.push('/login')
}

function openPopup(title, message, type = 'info') {
  popupTitle.value = title
  popupMessage.value = message
  popupType.value = type
  showPopup.value = true
}

function closePopup() {
  showPopup.value = false
}

watch(showPopup, async visible => {
  if (visible) {
    await nextTick()
    popupActionButton.value?.focus()
  }
})

function verifyRegistrationOtp() {
  sessionStorage.setItem('finconnect-registration-email', form.email.trim().toLowerCase())
  router.push({
    path: '/verify-registration-otp',
    query: { customerId: registeredCustomerId.value },
  })
}

function handlePopupAction() {
  const type = popupType.value
  closePopup()

  if (type === 'success') {
    verifyRegistrationOtp()
  } else if (type === 'duplicate') {
    goToLogin()
  } else if (type === 'warning' && registeredCustomerId.value) {
    verifyRegistrationOtp()
  }
}

/* ------------------------------------------------------------------
 * Security questions
 * ------------------------------------------------------------------ */

async function loadSecurityQuestions() {
  questionsLoading.value = true
  questionsError.value = ''
  questionsBackendUnavailable.value = false

  try {
    const response = await getSecurityQuestions()

    if (response.success) {
      securityQuestions.value = response.questions || []

      if (!securityQuestions.value.length) {
        questionsError.value = 'No security questions are available right now.'
      }
    } else {
      questionsError.value = response.message || 'Unable to load security questions.'
    }
  } catch (error) {
    questionsBackendUnavailable.value = error?.code === 'BACKEND_NOT_AVAILABLE'
    questionsError.value = getApiErrorMessage(error, 'Unable to load security questions.')
  } finally {
    questionsLoading.value = false
  }
}

function isQuestionSelected(questionId, currentIndex) {
  return form.securityAnswers.some((answer, index) =>
    index !== currentIndex &&
    Number(answer.questionId) === Number(questionId)
  )
}

function hasDuplicateQuestions() {
  const selected = form.securityAnswers
    .map(item => item.questionId)
    .filter(Boolean)

  return new Set(selected).size !== selected.length
}

function questionText(questionId) {
  return securityQuestions.value.find(
    question => Number(question.id) === Number(questionId)
  )?.question || 'Not selected'
}

/* ------------------------------------------------------------------
 * CAPTCHA
 * ------------------------------------------------------------------ */

async function refreshCaptcha() {
  if (captchaLoading.value) return

  captchaLoading.value = true
  captchaError.value = ''
  captchaBackendUnavailable.value = false
  form.captchaAnswer = ''

  try {
    const response = await getCaptcha()

    if (response.success && response.image) {
      captchaId.value = response.captchaId

      const image = response.image

      if (image.startsWith('data:')) {
        captchaImage.value = image
      } else if (image.trim().startsWith('<svg')) {
        captchaImage.value =
          `data:image/svg+xml;charset=utf-8,${encodeURIComponent(image)}`
      } else {
        captchaImage.value = image
      }
    } else {
      captchaId.value = ''
      captchaImage.value = ''
      captchaError.value = 'Unable to generate CAPTCHA.'
    }
  } catch (error) {
    captchaId.value = ''
    captchaImage.value = ''
    captchaBackendUnavailable.value = error?.code === 'BACKEND_NOT_AVAILABLE'
    captchaError.value = getApiErrorMessage(
      error,
      'Unable to load CAPTCHA. Check your connection and try again.'
    )
  } finally {
    captchaLoading.value = false
  }
}

function handleCaptchaRefreshClick() {
  clearFieldError('captchaAnswer')
  refreshCaptcha()
}

/* ------------------------------------------------------------------
 * Validation
 * ------------------------------------------------------------------ */

function validateForm() {
  const errors = {}

  if (form.firstName.trim().length < 2) {
    errors.firstName = 'First name must contain at least 2 characters.'
  }

  if (form.lastName.trim().length < 2) {
    errors.lastName = 'Last name must contain at least 2 characters.'
  }

  const email = form.email.trim()
  if (!email) {
    errors.email = 'Enter your email address.'
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address, for example name@example.com.'
  }

  if (!phoneNationalNumber.value.trim()) {
    errors.phoneNumber = 'Enter your mobile number.'
  } else if (!validatePhoneNumber()) {
    errors.phoneNumber = `Enter a valid mobile number for ${selectedCountryDetails.value?.name || 'the selected country'}.`
  }

  if (!/^[a-zA-Z0-9_]{4,30}$/.test(form.username.trim())) {
    errors.username = 'Username must contain 4–30 letters, numbers or underscores.'
  }

  const passwordError = validatePasswordStrength(form.password)
  if (passwordError) {
    errors.password = passwordError
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.'
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  const duplicateQuestions = hasDuplicateQuestions()

  form.securityAnswers.forEach((item, index) => {
    if (!item.questionId) {
      errors[`securityAnswers.${index}.questionId`] = 'Select a security question.'
    } else if (duplicateQuestions && isQuestionSelected(item.questionId, index)) {
      errors[`securityAnswers.${index}.questionId`] = 'Please select three different security questions.'
    }

    if (item.answer.trim().length < 2) {
      errors[`securityAnswers.${index}.answer`] = 'Answer must contain at least 2 characters.'
    }
  })

  if (!captchaId.value) {
    errors.captchaAnswer = 'CAPTCHA is not loaded. Refresh the CAPTCHA and try again.'
  } else if (!form.captchaAnswer.trim()) {
    errors.captchaAnswer = 'Enter the characters shown in the image.'
  }

  return errors
}

function errorsForStep(index, errors) {
  return Object.fromEntries(
    Object.entries(errors).filter(([key]) => STEPS[index].fields.includes(key))
  )
}

/* ------------------------------------------------------------------
 * Navigation
 * ------------------------------------------------------------------ */

async function goNext() {
  errorMessage.value = ''

  const stepErrors = errorsForStep(currentStep.value, validateForm())

  // Replace only this step's errors.
  STEPS[currentStep.value].fields.forEach(key => delete fieldErrors[key])
  Object.assign(fieldErrors, stepErrors)

  if (Object.keys(stepErrors).length) {
    shake()
    focusFirstError()
    return
  }

  currentStep.value += 1
  furthestStep.value = Math.max(furthestStep.value, currentStep.value)
  focusStepStart()
}

function goBack() {
  if (currentStep.value === 0 || loading.value) return
  errorMessage.value = ''
  currentStep.value -= 1
  focusStepStart()
}

function goToStep(index) {
  if (loading.value || registrationComplete.value) return
  if (index === currentStep.value) return

  // Any step can be opened directly; the final submit still validates
  // every step and returns to the first one with an error.
  errorMessage.value = ''
  currentStep.value = index
  furthestStep.value = Math.max(furthestStep.value, index)
  focusStepStart()
}

/* ------------------------------------------------------------------
 * Submission
 * ------------------------------------------------------------------ */

// Shows the right feedback for a failed registration request.
// Returns true when a specific field should receive focus.
function handleRegistrationError(error) {
  const status = error.response?.status
  const data = error.response?.data || {}
  const message = data.message

  if (!error.response) {
    errorMessage.value = getApiErrorMessage(
      error,
      'We could not reach FinConnect. Check your internet connection and try again.'
    )
    openPopup(
      error?.code === 'BACKEND_NOT_AVAILABLE' ? 'Not available yet' : 'Connection problem',
      errorMessage.value,
      'error'
    )
    return false
  }

  if (status === 403) {
    errorMessage.value = 'Your session has expired. Please submit the form again.'
    openPopup('Session expired', errorMessage.value, 'error')
    return false
  }

  // Field-level validation errors from the backend validator
  if (Array.isArray(data.errors) && data.errors.length) {
    const mapped = {}

    data.errors.forEach(item => {
      if (item?.field && !mapped[item.field]) {
        mapped[item.field] = item.message
      }
    })

    replaceFieldErrors(mapped)
    errorMessage.value = message || 'Please check the registration details.'
    return true
  }

  if (status === 400 && /captcha/i.test(message || '')) {
    errorMessage.value = message
    fieldErrors.captchaAnswer = message
    return true
  }

  if ((status === 400 || status === 409) && /already registered|already exists/i.test(message || '')) {
    errorMessage.value = message
    openPopup(
      'Account already registered',
      'An account with this email address, username or mobile number already exists. Please login, or use the forgot password option if you cannot access your account.',
      'duplicate'
    )
    return false
  }

  if (status === 502 && data.customerId) {
    // Account saved, but the OTP email could not be delivered.
    registeredCustomerId.value = data.customerId
    errorMessage.value = message
    openPopup('Verification email not sent', message, 'warning')
    return false
  }

  errorMessage.value = getApiErrorMessage(error, 'Registration failed. Please try again.')
  openPopup('Registration unsuccessful', errorMessage.value, 'error')
  return false
}

async function handleRegistration() {
  // Prevent duplicate submissions
  if (loading.value || registrationComplete.value) return

  errorMessage.value = ''
  successMessage.value = ''

  const errors = validateForm()
  replaceFieldErrors(errors)

  const errorKeys = Object.keys(errors)

  if (errorKeys.length) {
    // Jump to the earliest step that needs attention.
    currentStep.value = Math.min(...errorKeys.map(stepIndexForField))
    errorMessage.value = errorKeys.length === 1
      ? Object.values(errors)[0]
      : `Please correct the ${errorKeys.length} highlighted fields.`
    shake()
    focusFirstError()
    return
  }

  loading.value = true
  let focusInvalidField = false

  try {
    const registrationData = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      username: form.username.trim(),
      phoneNumber: formattedPhoneNumber.value,
      password: form.password,
      captchaId: captchaId.value,
      captchaAnswer: form.captchaAnswer.trim(),
      securityAnswers: form.securityAnswers.map(item => ({
        questionId: Number(item.questionId),
        answer: item.answer.trim(),
      })),
    }

    const response = await registerCustomer(registrationData)

    if (response.success) {
      registeredCustomerId.value = response.customerId
      sessionStorage.setItem('finconnect-registration-email', form.email.trim().toLowerCase())
      registrationComplete.value = true
      successMessage.value =
        response.message || 'Your registration has been submitted successfully.'

      openPopup(
        'Registration successful',
        response.message || 'Your account is ready for email verification. Check your inbox and spam folder, or resend the code from the verification page.',
        'success'
      )

      form.password = ''
      form.confirmPassword = ''
      form.captchaAnswer = ''

      form.securityAnswers.forEach(item => {
        item.answer = ''
      })
    } else {
      errorMessage.value = response.message || 'Registration could not be completed.'
      await refreshCaptcha()
    }
  } catch (error) {
    focusInvalidField = handleRegistrationError(error) === true
    await refreshCaptcha()
  } finally {
    loading.value = false
  }

  if (focusInvalidField) {
    const keys = Object.keys(fieldErrors)
    if (keys.length) {
      currentStep.value = Math.min(...keys.map(stepIndexForField))
    }
    shake()
    focusFirstError()
  }
}

function handleSubmit() {
  if (isLastStep.value) {
    handleRegistration()
  } else {
    goNext()
  }
}

const submitDisabled = computed(() =>
  loading.value ||
  questionsLoading.value ||
  captchaLoading.value ||
  !captchaId.value ||
  registrationComplete.value
)

onMounted(() => {
  loadSecurityQuestions()
  refreshCaptcha()
})
</script>

<template>
  <AuthShell
    title="Open your FinConnect account"
    description="Four short steps. Your progress is kept while you move between them."
    card-width="640px"
  >
    <template #actions>
      <span class="fc-header__who">Already registered?</span>
      <RouterLink to="/login" class="fc-btn fc-btn--secondary">Log in</RouterLink>
    </template>

    <template #panel>
      <div class="fc-pmeter">
        <div class="fc-split">
          <span>Form completed</span>
          <strong style="color: #FFFFFF">{{ registrationComplete ? 100 : completion }}%</strong>
        </div>
        <div
          class="fc-pmeter__track"
          role="progressbar"
          aria-label="Form completed"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="registrationComplete ? 100 : completion"
        >
          <span :style="{ width: `${registrationComplete ? 100 : completion}%` }"></span>
        </div>
      </div>

      <ol class="fc-pstep-list" aria-label="Registration steps">
        <li v-for="(item, index) in STEPS" :key="item.key">
          <button
            type="button"
            class="fc-pstep"
            :class="`is-${stepStatus(index)}`"
            :aria-current="index === currentStep ? 'step' : undefined"
            :disabled="loading || registrationComplete"
            @click="goToStep(index)"
          >
            <span class="fc-pstep__dot">
              <Check v-if="stepStatus(index) === 'done'" :size="15" :stroke-width="3" aria-hidden="true" />
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span class="fc-pstep__text">
              <span class="fc-pstep__title">{{ item.title }}</span>
              <span class="fc-pstep__desc">{{ item.description }}</span>
            </span>
            <span class="sr-only">{{ stepStatus(index) === 'done' ? '(completed)' : '' }}</span>
          </button>
        </li>
      </ol>

      <p class="fc-pnote">{{ step.tip }}</p>
    </template>

    <form
      class="fc-form reg-form"
      :class="{ 'fc-shake': shaking }"
      novalidate
      :aria-busy="loading"
      @submit.prevent="handleSubmit"
      @animationend.self="shaking = false"
    >
      <div>
        <div class="fc-mobile-progress" style="margin-bottom: 16px">
          <div class="fc-split fc-note">
            <span>Step {{ currentStep + 1 }} of {{ STEPS.length }}</span>
            <span>{{ registrationComplete ? 100 : completion }}% complete</span>
          </div>
          <div class="fc-progress" aria-hidden="true">
            <span :style="{ width: `${((currentStep + 1) / STEPS.length) * 100}%` }"></span>
          </div>
        </div>
        <p class="fc-note fc-hide-compact">Step {{ currentStep + 1 }} of {{ STEPS.length }}</p>
        <h1 class="fc-h1" style="margin-top: 4px">{{ step.title }}</h1>
        <p class="fc-sub">{{ step.description }}</p>
      </div>

      <fieldset class="fc-fieldset" :disabled="loading || registrationComplete">
        <legend class="sr-only">{{ step.title }}</legend>

        <!-- STEP 1: PERSONAL & CONTACT -->
        <div v-show="currentStep === 0" class="fc-grid-2 fc-pane">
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
              :aria-describedby="describedBy('firstName')"
              @input="clearFieldError('firstName')"
            />
            <p v-if="fieldErrors.firstName" :id="errorId('firstName')" class="fc-error">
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
              :aria-describedby="describedBy('lastName')"
              @input="clearFieldError('lastName')"
            />
            <p v-if="fieldErrors.lastName" :id="errorId('lastName')" class="fc-error">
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
              :aria-describedby="describedBy('email', 'email-hint')"
              @input="clearFieldError('email')"
            />
            <p v-if="fieldErrors.email" :id="errorId('email')" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.email }}
            </p>
            <p v-else id="email-hint" class="fc-hint">We'll send your verification code here.</p>
          </div>

          <div class="fc-field">
            <label for="phoneNumber" class="fc-label">Mobile number<span class="fc-req" aria-hidden="true">*</span></label>
            <div class="phone" :class="{ 'is-invalid': fieldErrors.phoneNumber }">
              <label class="phone__country">
                <span class="sr-only">Country calling code</span>
                <span aria-hidden="true">{{ countryFlag(selectedCountry) }} {{ selectedCountryDetails?.dialCode }}</span>
                <select
                  v-model="selectedCountry"
                  autocomplete="tel-country-code"
                  @change="clearFieldError('phoneNumber')"
                >
                  <option v-for="country in countryOptions" :key="country.code" :value="country.code">
                    {{ country.name }} ({{ country.dialCode }})
                  </option>
                </select>
              </label>
              <input
                id="phoneNumber"
                v-model="phoneNationalNumber"
                class="phone__input"
                type="tel"
                inputmode="tel"
                autocomplete="tel-national"
                maxlength="20"
                aria-required="true"
                :aria-invalid="fieldErrors.phoneNumber ? 'true' : 'false'"
                :aria-describedby="describedBy('phoneNumber', 'phoneNumber-hint')"
                @input="clearFieldError('phoneNumber')"
              />
            </div>
            <p v-if="fieldErrors.phoneNumber" :id="errorId('phoneNumber')" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.phoneNumber }}
            </p>
            <p v-else id="phoneNumber-hint" class="fc-hint">Without the country code.</p>
          </div>
        </div>

        <!-- STEP 2: LOGIN CREDENTIALS -->
        <div v-show="currentStep === 1" class="fc-grid-2 fc-pane">
          <div class="fc-field fc-span-all">
            <label for="username" class="fc-label">Username<span class="fc-req" aria-hidden="true">*</span></label>
            <input
              id="username"
              v-model="form.username"
              class="fc-input"
              type="text"
              minlength="4"
              maxlength="30"
              autocomplete="username"
              autocapitalize="none"
              spellcheck="false"
              aria-required="true"
              :aria-invalid="fieldErrors.username ? 'true' : 'false'"
              :aria-describedby="describedBy('username', 'username-hint')"
              @input="clearFieldError('username')"
            />
            <p v-if="fieldErrors.username" :id="errorId('username')" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.username }}
            </p>
            <p v-else id="username-hint" class="fc-hint">4–30 letters, numbers or underscores. You can log in with this or your email.</p>
          </div>

          <div class="fc-field">
            <label for="password" class="fc-label">Password<span class="fc-req" aria-hidden="true">*</span></label>
            <div class="fc-input-wrap">
              <input
                id="password"
                v-model="form.password"
                class="fc-input"
                :type="showPassword ? 'text' : 'password'"
                minlength="12"
                maxlength="128"
                autocomplete="new-password"
                aria-required="true"
                :aria-invalid="fieldErrors.password ? 'true' : 'false'"
                :aria-describedby="describedBy('password', 'password-strength')"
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
            <p v-if="fieldErrors.password" :id="errorId('password')" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.password }}
            </p>
          </div>

          <div class="fc-field">
            <label for="confirmPassword" class="fc-label">Confirm password<span class="fc-req" aria-hidden="true">*</span></label>
            <div class="fc-input-wrap">
              <input
                id="confirmPassword"
                v-model="form.confirmPassword"
                class="fc-input"
                :type="showConfirmPassword ? 'text' : 'password'"
                maxlength="128"
                autocomplete="new-password"
                aria-required="true"
                :aria-invalid="fieldErrors.confirmPassword || (form.confirmPassword && !passwordsMatch) ? 'true' : 'false'"
                :aria-describedby="describedBy('confirmPassword', 'confirmPassword-status')"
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
            <p v-if="fieldErrors.confirmPassword" :id="errorId('confirmPassword')" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.confirmPassword }}
            </p>
            <div id="confirmPassword-status" aria-live="polite">
              <template v-if="!fieldErrors.confirmPassword && form.confirmPassword">
                <p v-if="passwordsMatch" class="fc-ok"><CircleCheck :size="14" aria-hidden="true" />Passwords match.</p>
                <p v-else class="fc-error"><CircleAlert :size="14" aria-hidden="true" />Passwords do not match.</p>
              </template>
            </div>
          </div>

          <PasswordStrength id="password-strength" class="fc-span-all" :password="form.password" />
        </div>

        <!-- STEP 3: ACCOUNT RECOVERY -->
        <div v-show="currentStep === 2" class="fc-stack-s fc-pane">
          <div v-if="questionsLoading" class="fc-card fc-row-wrap fc-note" role="status">
            <LoaderCircle class="fc-spin" :size="18" aria-hidden="true" />
            Loading security questions&hellip;
          </div>

          <div v-else-if="questionsError" class="fc-alert fc-alert--error" role="alert">
            <CircleAlert :size="18" aria-hidden="true" />
            <div>
              <p>{{ questionsError }}</p>
              <button v-if="!questionsBackendUnavailable" type="button" class="fc-link" @click="loadSecurityQuestions">Try again</button>
            </div>
          </div>

          <template v-else>
            <div
              v-for="(item, index) in form.securityAnswers"
              :key="index"
              class="fc-card fc-stack-s"
              :class="{ 'fc-card--ok': item.questionId && item.answer.trim().length >= 2 }"
            >
              <div class="fc-split">
                <span class="fc-strong" style="font-size: 14px">Question {{ index + 1 }} of 3</span>
                <span v-if="item.questionId && item.answer.trim().length >= 2" class="fc-chip fc-chip--ok">
                  <Check :size="12" :stroke-width="3" aria-hidden="true" />Answered
                </span>
              </div>
              <div class="fc-grid-2">
                <div class="fc-field">
                  <label :for="`securityQuestion-${index}`" class="fc-label">Question</label>
                  <select
                    :id="`securityQuestion-${index}`"
                    v-model="item.questionId"
                    class="fc-input"
                    aria-required="true"
                    :aria-invalid="fieldErrors[`securityAnswers.${index}.questionId`] ? 'true' : 'false'"
                    :aria-describedby="describedBy(`securityAnswers.${index}.questionId`)"
                    @change="clearFieldError(`securityAnswers.${index}.questionId`)"
                  >
                    <option value="" disabled>Choose a question</option>
                    <option
                      v-for="question in securityQuestions"
                      :key="question.id"
                      :value="question.id"
                      :disabled="isQuestionSelected(question.id, index)"
                    >
                      {{ question.question }}
                    </option>
                  </select>
                  <p
                    v-if="fieldErrors[`securityAnswers.${index}.questionId`]"
                    :id="errorId(`securityAnswers.${index}.questionId`)"
                    class="fc-error"
                  >
                    <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors[`securityAnswers.${index}.questionId`] }}
                  </p>
                </div>

                <div class="fc-field">
                  <label :for="`securityAnswer-${index}`" class="fc-label">Your answer</label>
                  <input
                    :id="`securityAnswer-${index}`"
                    v-model="item.answer"
                    class="fc-input"
                    type="text"
                    minlength="2"
                    maxlength="100"
                    autocomplete="off"
                    aria-required="true"
                    :aria-invalid="fieldErrors[`securityAnswers.${index}.answer`] ? 'true' : 'false'"
                    :aria-describedby="describedBy(`securityAnswers.${index}.answer`)"
                    @input="clearFieldError(`securityAnswers.${index}.answer`)"
                  />
                  <p
                    v-if="fieldErrors[`securityAnswers.${index}.answer`]"
                    :id="errorId(`securityAnswers.${index}.answer`)"
                    class="fc-error"
                  >
                    <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors[`securityAnswers.${index}.answer`] }}
                  </p>
                </div>
              </div>
            </div>
          </template>
        </div>

        <!-- STEP 4: REVIEW & VERIFY -->
        <div v-show="currentStep === 3" class="fc-stack fc-pane">
          <div class="fc-stack-xs">
            <div class="fc-split">
              <h2 class="fc-h2">Personal &amp; contact</h2>
              <button type="button" class="fc-link" @click="goToStep(0)">Edit</button>
            </div>
            <div class="fc-list">
              <div class="fc-row"><span class="fc-row__label">Name</span><span class="fc-row__value">{{ `${form.firstName} ${form.lastName}`.trim() || '—' }}</span></div>
              <div class="fc-row"><span class="fc-row__label">Email</span><span class="fc-row__value">{{ form.email.trim() || '—' }}</span></div>
              <div class="fc-row"><span class="fc-row__label">Mobile</span><span class="fc-row__value">{{ displayPhoneNumber || '—' }}</span></div>
            </div>
          </div>

          <div class="fc-stack-xs">
            <div class="fc-split">
              <h2 class="fc-h2">Login</h2>
              <button type="button" class="fc-link" @click="goToStep(1)">Edit</button>
            </div>
            <div class="fc-list">
              <div class="fc-row"><span class="fc-row__label">Username</span><span class="fc-row__value">{{ form.username.trim() || '—' }}</span></div>
              <div class="fc-row"><span class="fc-row__label">Password</span><span class="fc-row__value">{{ form.password ? '•'.repeat(Math.min(form.password.length, 12)) : '—' }}</span></div>
            </div>
          </div>

          <div class="fc-stack-xs">
            <div class="fc-split">
              <h2 class="fc-h2">Security questions</h2>
              <button type="button" class="fc-link" @click="goToStep(2)">Edit</button>
            </div>
            <div class="fc-list">
              <div v-for="(item, index) in form.securityAnswers" :key="index" class="fc-row">
                <span class="fc-row__main">{{ questionText(item.questionId) }}</span>
                <span v-if="item.questionId && item.answer.trim().length >= 2" class="fc-chip fc-chip--ok">Answered</span>
                <span v-else class="fc-chip fc-chip--wait">Needs an answer</span>
              </div>
            </div>
          </div>

          <div class="fc-card fc-card--blue fc-stack-s">
            <div>
              <h2 class="fc-h2">Security check</h2>
              <p class="fc-note" style="margin-top: 4px">Type the characters in the picture. This stops automated sign-ups.</p>
            </div>

            <div class="captcha">
              <div class="captcha__image" aria-live="polite">
                <img
                  v-if="captchaImage && !captchaLoading"
                  :src="captchaImage"
                  alt="CAPTCHA image. If you cannot read it, select Get a new picture."
                />
                <span v-else-if="captchaLoading" class="fc-row-wrap fc-note">
                  <LoaderCircle class="fc-spin" :size="16" aria-hidden="true" />Loading&hellip;
                </span>
                <span v-else class="fc-row-wrap fc-error">
                  <TriangleAlert :size="16" aria-hidden="true" />Picture unavailable
                </span>
              </div>
              <button
                v-if="!captchaBackendUnavailable"
                type="button"
                class="fc-btn fc-btn--secondary"
                :disabled="captchaLoading"
                @click="handleCaptchaRefreshClick"
              >
                <RefreshCw :size="16" :class="{ 'fc-spin': captchaLoading }" aria-hidden="true" />
                Get a new picture
              </button>
            </div>

            <p v-if="captchaError" class="fc-error" role="alert">
              <CircleAlert :size="14" aria-hidden="true" />{{ captchaError }}
            </p>

            <div class="fc-field" style="max-width: 280px">
              <label for="captchaAnswer" class="fc-label">Characters in the picture<span class="fc-req" aria-hidden="true">*</span></label>
              <input
                id="captchaAnswer"
                v-model="form.captchaAnswer"
                class="fc-input"
                type="text"
                maxlength="10"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                aria-required="true"
                :aria-invalid="fieldErrors.captchaAnswer ? 'true' : 'false'"
                :aria-describedby="describedBy('captchaAnswer')"
                @input="clearFieldError('captchaAnswer')"
              />
              <p v-if="fieldErrors.captchaAnswer" :id="errorId('captchaAnswer')" class="fc-error">
                <CircleAlert :size="14" aria-hidden="true" />{{ fieldErrors.captchaAnswer }}
              </p>
            </div>
          </div>
        </div>
      </fieldset>

      <div v-if="errorMessage && !registrationComplete" class="fc-alert fc-alert--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />
        <div>
          <p class="fc-alert__title">Your account isn't created yet</p>
          <p>{{ errorMessage }}</p>
        </div>
      </div>

      <div v-if="registrationComplete" class="fc-card fc-card--ok fc-stack-s" role="status">
        <p class="fc-row-wrap fc-strong" style="margin: 0; color: var(--fc-green-ink)">
          <CircleCheck :size="20" aria-hidden="true" />Account created
        </p>
        <p class="fc-note">{{ successMessage }} Check your inbox and spam folder. If the code does not arrive, use Resend code on the verification page.</p>
        <div>
          <button type="button" class="fc-btn" @click="verifyRegistrationOtp">Verify my email</button>
        </div>
      </div>

      <!-- Opens in a new tab so the half-filled form is kept. -->
      <p v-if="isLastStep && !registrationComplete" class="fc-note">
        By creating an account you agree to the
        <RouterLink to="/terms" target="_blank">Terms of Service</RouterLink>
        and
        <RouterLink to="/privacy" target="_blank">Privacy Policy</RouterLink>.
      </p>

      <div v-if="!registrationComplete" class="fc-form-foot">
        <span class="fc-note">Step {{ currentStep + 1 }} of {{ STEPS.length }}</span>
        <div class="fc-row-wrap">
          <button
            v-if="currentStep > 0"
            type="button"
            class="fc-btn fc-btn--secondary"
            :disabled="loading"
            @click="goBack"
          >
            Back
          </button>
          <button v-if="!isLastStep" type="submit" class="fc-btn">Continue</button>
          <button v-else type="submit" class="fc-btn" :disabled="submitDisabled">
            <LoaderCircle v-if="loading" class="fc-spin" :size="18" aria-hidden="true" />
            {{ loading ? 'Creating your account…' : 'Create my account' }}
          </button>
        </div>
      </div>
    </form>
  </AuthShell>

  <!-- Registration feedback dialog -->
  <Teleport to="body">
    <div
      v-if="showPopup"
      class="popup-backdrop"
      @click.self="closePopup"
      @keydown.esc="closePopup"
    >
      <section
        class="popup"
        :class="`is-${popupType}`"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="feedback-popup-title"
        aria-describedby="feedback-popup-message"
      >
        <div class="popup__icon" aria-hidden="true">
          <CircleCheck v-if="popupType === 'success'" :size="24" />
          <UserRound v-else-if="popupType === 'duplicate'" :size="24" />
          <TriangleAlert v-else-if="popupType === 'warning'" :size="24" />
          <CircleAlert v-else :size="24" />
        </div>

        <h2 id="feedback-popup-title" class="fc-h2">{{ popupTitle }}</h2>
        <p id="feedback-popup-message" class="fc-sub">{{ popupMessage }}</p>

        <div class="popup__actions">
          <button
            v-if="popupType === 'success' || popupType === 'duplicate'"
            type="button"
            class="fc-btn fc-btn--secondary"
            @click="closePopup"
          >
            Not now
          </button>
          <button ref="popupActionButton" type="button" class="fc-btn" @click="handlePopupAction">
            <template v-if="popupType === 'success'">Verify my email</template>
            <template v-else-if="popupType === 'duplicate'">Go to login</template>
            <template v-else-if="popupType === 'warning' && registeredCustomerId">Continue to verification</template>
            <template v-else>Close</template>
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.reg-form {
  gap: 28px;
}

/* ---------- Phone number ---------- */

.phone {
  display: flex;
  min-height: 44px;
  border: 1px solid var(--fc-field-line);
  border-radius: 8px;
  background: var(--fc-surface);
}

.phone:focus-within {
  border-color: var(--fc-blue);
  outline: 2px solid var(--fc-blue);
}

.phone.is-invalid {
  border-color: var(--fc-red);
}

.phone.is-invalid:focus-within {
  outline-color: var(--fc-red);
}

.phone__country {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  padding: 0 12px;
  border-right: 1px solid var(--fc-line);
  border-radius: 8px 0 0 8px;
  color: var(--fc-ink);
  background: var(--fc-page);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}

.phone__country select {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}

.phone__input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border: 0;
  border-radius: 0 8px 8px 0;
  outline: none;
  color: var(--fc-ink);
  background: transparent;
  font-size: 15px;
}

/* ---------- CAPTCHA ---------- */

.captcha {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.captcha__image {
  display: grid;
  place-items: center;
  width: 200px;
  height: 64px;
  overflow: hidden;
  border: 1px solid var(--fc-line);
  border-radius: 8px;
  background: var(--fc-surface);
}

.captcha__image img {
  display: block;
  max-width: 100%;
  max-height: 100%;
}

/* ---------- Dialog ---------- */

.popup-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(22, 24, 29, 0.45);
}

.popup {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  max-width: 440px;
  padding: 28px;
  border: 1px solid var(--fc-line);
  border-radius: 16px;
  background: var(--fc-surface);
}

.popup__icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-bottom: 12px;
  border-radius: 50%;
  color: var(--fc-blue-deep);
  background: var(--fc-blue-soft);
}

.popup.is-success .popup__icon {
  color: var(--fc-green);
  background: var(--fc-green-soft);
}

.popup.is-warning .popup__icon {
  color: var(--fc-amber-ink);
  background: var(--fc-amber-soft);
}

.popup.is-error .popup__icon {
  color: var(--fc-red);
  background: var(--fc-red-tint);
}

.popup__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

@media (max-width: 600px) {
  .phone__input {
    font-size: 16px;
  }
}
</style>
