<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { CircleAlert, CircleCheck, LoaderCircle, RotateCw } from '@lucide/vue'

import ConfirmLeaveDialog from '@/components/ConfirmLeaveDialog.vue'
import CustomerShell from '@/components/dashboard/CustomerShell.vue'
import {
  getApiErrorMessage,
  getCurrentCustomer,
  requestEmailChange,
  requestPasswordReset,
  updateProfile,
  verifyEmailChange,
} from '@/services/api'
import { updateSnapshotCustomer } from '@/services/dashboardSnapshot'
import { startSignedInPasswordReset } from '@/services/passwordResetHandoff'
import {
  getProfileForm,
  hasProfileChanges,
  normaliseMobile,
  validateNewEmail,
  validateProfile,
} from '@/services/profileDetails'
import { logoutCustomerSession } from '@/services/session'

const route = useRoute()
const router = useRouter()

const customer = ref(null)
const loading = ref(true)
const loadError = ref('')
const loggingOut = ref(false)
const logoutError = ref('')

function goToLogin() {
  return router.replace({ name: 'Login', query: { redirect: route.fullPath } })
}

function setCustomer(value) {
  customer.value = value
  updateSnapshotCustomer(value)
}

async function loadCustomer() {
  loading.value = true
  loadError.value = ''

  try {
    const response = await getCurrentCustomer()
    if (!response?.success || !response.customer) {
      await goToLogin()
      return
    }
    customer.value = response.customer
    Object.assign(form, getProfileForm(response.customer))
  } catch (error) {
    loadError.value = getApiErrorMessage(error, 'We could not load your profile. Check your connection and try again.')
  } finally {
    loading.value = false
  }
}

/* ------------------------------------------------------------------
 * Name and mobile number
 * ------------------------------------------------------------------ */

const FIELDS = [
  { key: 'firstName', label: 'First name', type: 'text', autocomplete: 'given-name' },
  { key: 'lastName', label: 'Last name', type: 'text', autocomplete: 'family-name' },
  { key: 'mobile', label: 'Mobile number', type: 'tel', autocomplete: 'tel' },
]

const form = reactive(getProfileForm(null))
const errors = reactive({ firstName: '', lastName: '', mobile: '' })
const saving = ref(false)
const saveError = ref('')
const saved = ref(false)

const changed = computed(() => Boolean(customer.value) && hasProfileChanges(form, customer.value))

function editField(key) {
  errors[key] = ''
  saveError.value = ''
  saved.value = false
}

function undoChanges() {
  Object.assign(form, getProfileForm(customer.value))
  Object.keys(errors).forEach(editField)
}

async function saveDetails() {
  if (saving.value || !changed.value) return

  const found = validateProfile(form)
  Object.keys(errors).forEach(key => { errors[key] = found[key] || '' })
  const firstError = FIELDS.find(field => errors[field.key])
  if (firstError) {
    document.getElementById(firstError.key)?.focus()
    return
  }

  saving.value = true
  saveError.value = ''
  saved.value = false

  try {
    const response = await updateProfile({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      mobile: normaliseMobile(form.mobile),
    })
    setCustomer(response.customer)
    Object.assign(form, getProfileForm(response.customer))
    saved.value = true
  } catch (error) {
    if (error.response?.status === 401) {
      await goToLogin()
      return
    }
    saveError.value = getApiErrorMessage(error, 'Your changes were not saved. Check your connection and try again.')
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------------------
 * Email: it is the login, so a code sent to the new address confirms it
 * ------------------------------------------------------------------ */

const emailStep = ref('') // '', 'address' or 'code'
const newEmail = ref('')
const emailCode = ref('')
const emailError = ref('')
const emailNote = ref('')
const emailBusy = ref(false)

async function focusField(id) {
  await nextTick()
  document.getElementById(id)?.focus()
}

function startEmailChange() {
  emailStep.value = 'address'
  newEmail.value = ''
  emailError.value = ''
  emailNote.value = ''
  focusField('newEmail')
}

function cancelEmailChange() {
  emailStep.value = ''
  emailCode.value = ''
  emailError.value = ''
  emailNote.value = ''
  focusField('changeEmail')
}

async function runEmailStep(action, fallback) {
  if (emailBusy.value) return
  emailBusy.value = true
  emailError.value = ''

  try {
    await action()
  } catch (error) {
    if (error.response?.status === 401) {
      await goToLogin()
      return
    }
    emailError.value = getApiErrorMessage(error, fallback)
  } finally {
    emailBusy.value = false
  }
}

function sendEmailCode() {
  const email = newEmail.value.trim().toLowerCase()
  emailError.value = validateNewEmail(email, customer.value?.email)
  if (emailError.value) {
    focusField('newEmail')
    return
  }

  return runEmailStep(async () => {
    const response = await requestEmailChange({ email })
    if (response?.success === false) {
      emailError.value = response.message || 'We could not send a code to this address.'
      return
    }
    newEmail.value = email
    emailCode.value = ''
    emailNote.value = response?.message || `We sent a 6-digit code to ${email}.`
    emailStep.value = 'code'
    focusField('emailCode')
  }, 'We could not send the code. Check your connection and try again.')
}

function confirmEmail() {
  const otp = emailCode.value.trim()
  if (!/^\d{6}$/.test(otp)) {
    emailError.value = 'Enter the 6-digit code from the email.'
    focusField('emailCode')
    return
  }

  return runEmailStep(async () => {
    const response = await verifyEmailChange({ email: newEmail.value, otp })
    setCustomer(response.customer)
    cancelEmailChange()
    emailNote.value = 'Your email is changed. Use it the next time you log in.'
  }, 'We could not confirm the code. Check your connection and try again.')
}

/* ------------------------------------------------------------------
 * Password
 * ------------------------------------------------------------------ */

const resetSending = ref(false)
const resetError = ref('')

async function changePassword() {
  if (resetSending.value) return
  resetSending.value = true
  resetError.value = ''

  try {
    /* Sends the code, then opens the reset page at the step where it is entered. */
    const response = await startSignedInPasswordReset({
      email: customer.value.email,
      requestReset: requestPasswordReset,
      router,
    })
    if (response?.success === false) {
      resetError.value = response.message || 'Unable to send a verification code.'
    }
  } catch (error) {
    resetError.value = getApiErrorMessage(error, 'Unable to send a verification code right now.')
  } finally {
    resetSending.value = false
  }
}

/* ------------------------------------------------------------------
 * Leaving
 * ------------------------------------------------------------------ */

const leaveDialogOpen = ref(false)
let resolveLeave = null

function answerLeave(leave) {
  leaveDialogOpen.value = false
  resolveLeave?.(leave)
  resolveLeave = null
}

onBeforeRouteLeave(to => {
  if (to.name === 'Login' || !changed.value) return true
  resolveLeave?.(false)
  leaveDialogOpen.value = true
  return new Promise(resolve => {
    resolveLeave = resolve
  })
})

/* Reload or closing the tab: the browser shows its own warning. */
function warnBeforeUnload(event) {
  if (!changed.value) return
  event.preventDefault()
  event.returnValue = ''
}

function goToSection(id) {
  if (id === 'new') router.push({ name: 'NewEnquiry' })
  else router.push({ name: 'CustomerDashboard', hash: id === 'home' ? '' : `#${id}` })
}

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  logoutError.value = ''

  try {
    const result = await logoutCustomerSession({ router })
    if (!result.ok) logoutError.value = result.message
  } finally {
    loggingOut.value = false
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', warnBeforeUnload)
  loadCustomer()
})

onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload))
</script>

<template>
  <CustomerShell
    :customer="customer"
    active="profile"
    :logging-out="loggingOut"
    @navigate="goToSection"
    @logout="handleLogout"
  >
    <div class="pf-head">
      <RouterLink to="/dashboard" class="fc-link">&larr; Back to my dashboard</RouterLink>
      <h1>Your profile</h1>
    </div>

    <div v-if="logoutError" class="fc-alert fc-alert--error" role="alert">
      <CircleAlert :size="18" aria-hidden="true" />
      <p>{{ logoutError }}</p>
    </div>

    <div v-if="loading" class="db-card fc-row-wrap" role="status">
      <LoaderCircle class="fc-spin" :size="18" aria-hidden="true" />
      <span>Loading your profile…</span>
    </div>

    <div v-else-if="loadError" class="db-card fc-stack-s" role="alert">
      <div class="fc-alert fc-alert--error">
        <CircleAlert :size="18" aria-hidden="true" />
        <p>{{ loadError }}</p>
      </div>
      <div>
        <button type="button" class="fc-btn" @click="loadCustomer">
          <RotateCw :size="16" aria-hidden="true" />
          Try again
        </button>
      </div>
    </div>

    <div v-else-if="customer" class="pf-cols">
      <section class="db-card" aria-labelledby="details-title">
        <h2 id="details-title" class="fc-h2">Your details</h2>

        <form class="pf-form" novalidate @submit.prevent="saveDetails">
          <div v-for="field in FIELDS" :key="field.key" class="fc-field" :class="{ 'pf-wide': field.key === 'mobile' }">
            <label :for="field.key" class="fc-label">{{ field.label }}</label>
            <input
              :id="field.key"
              v-model="form[field.key]"
              class="fc-input"
              :type="field.type"
              :autocomplete="field.autocomplete"
              :aria-invalid="errors[field.key] ? 'true' : 'false'"
              :aria-describedby="errors[field.key] ? `${field.key}-error` : undefined"
              @input="editField(field.key)"
            />
            <p v-if="errors[field.key]" :id="`${field.key}-error`" class="fc-error">
              <CircleAlert :size="14" aria-hidden="true" />{{ errors[field.key] }}
            </p>
          </div>

          <div v-if="saveError" class="fc-alert fc-alert--error pf-wide" role="alert">
            <CircleAlert :size="18" aria-hidden="true" />
            <p>{{ saveError }}</p>
          </div>

          <div class="pf-actions pf-wide">
            <button type="submit" class="fc-btn" :disabled="!changed || saving">
              <LoaderCircle v-if="saving" class="fc-spin" :size="16" aria-hidden="true" />
              {{ saving ? 'Saving…' : 'Save changes' }}
            </button>
            <button v-if="changed && !saving" type="button" class="fc-btn fc-btn--secondary" @click="undoChanges">Undo</button>
            <p class="pf-saved" role="status">
              <template v-if="saved"><CircleCheck :size="18" aria-hidden="true" />Changes saved</template>
            </p>
          </div>
        </form>
      </section>

      <section class="db-card" aria-labelledby="login-title">
        <h2 id="login-title" class="fc-h2">Logging in</h2>

        <div class="pf-row">
          <div>
            <h3>Email</h3>
            <p>{{ customer.email }}</p>
          </div>
          <button v-if="!emailStep" id="changeEmail" type="button" class="fc-link" @click="startEmailChange">Change email</button>
        </div>

        <form v-if="emailStep === 'address'" class="pf-email" novalidate @submit.prevent="sendEmailCode">
          <div class="fc-field">
            <label for="newEmail" class="fc-label">New email address</label>
            <input
              id="newEmail"
              v-model="newEmail"
              class="fc-input"
              type="email"
              autocomplete="email"
              :aria-invalid="emailError ? 'true' : 'false'"
              aria-describedby="email-message"
              @input="emailError = ''"
            />
            <p v-if="!emailError" id="email-message" class="fc-hint">We will send a code to this address to check that it is yours.</p>
            <p v-else id="email-message" class="fc-error"><CircleAlert :size="14" aria-hidden="true" />{{ emailError }}</p>
          </div>
          <div class="pf-actions">
            <button type="submit" class="fc-btn" :disabled="emailBusy">{{ emailBusy ? 'Sending code…' : 'Send code' }}</button>
            <button type="button" class="fc-btn fc-btn--secondary" @click="cancelEmailChange">Cancel</button>
          </div>
        </form>

        <form v-else-if="emailStep === 'code'" class="pf-email" novalidate @submit.prevent="confirmEmail">
          <p role="status">{{ emailNote }}</p>
          <div class="fc-field">
            <label for="emailCode" class="fc-label">6-digit code</label>
            <input
              id="emailCode"
              v-model="emailCode"
              class="fc-input pf-code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              :aria-invalid="emailError ? 'true' : 'false'"
              :aria-describedby="emailError ? 'code-error' : undefined"
              @input="emailError = ''"
            />
            <p v-if="emailError" id="code-error" class="fc-error"><CircleAlert :size="14" aria-hidden="true" />{{ emailError }}</p>
          </div>
          <div class="pf-actions">
            <button type="submit" class="fc-btn" :disabled="emailBusy">{{ emailBusy ? 'Checking…' : 'Confirm email' }}</button>
            <button type="button" class="fc-btn fc-btn--secondary" @click="cancelEmailChange">Cancel</button>
            <button type="button" class="fc-link" :disabled="emailBusy" @click="sendEmailCode">Send a new code</button>
          </div>
        </form>

        <p v-else-if="emailNote" class="pf-saved" role="status"><CircleCheck :size="18" aria-hidden="true" />{{ emailNote }}</p>

        <div class="pf-row">
          <div>
            <h3>Password</h3>
            <p>We email you a code before you choose a new one.</p>
          </div>
          <button type="button" class="fc-link" :disabled="resetSending" @click="changePassword">
            {{ resetSending ? 'Sending code…' : 'Change password' }}
          </button>
        </div>
        <div v-if="resetError" class="fc-alert fc-alert--error" role="alert">
          <CircleAlert :size="18" aria-hidden="true" />
          <p>{{ resetError }}</p>
        </div>
      </section>
    </div>

    <ConfirmLeaveDialog
      :open="leaveDialogOpen"
      title="Leave without saving?"
      message="The changes to your details are not saved yet."
      @stay="answerLeave(false)"
      @leave="answerLeave(true)"
    />
  </CustomerShell>
</template>

<style scoped>
.pf-head .fc-link {
  font-size: 14px;
  text-decoration: none;
}

.pf-head h1 {
  margin-top: 10px;
  font-family: var(--fc-display);
  font-size: 30px;
  font-weight: 600;
  line-height: 1.2;
}

.pf-cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 22px;
}

.pf-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 18px 16px;
  margin-top: 18px;
}

.pf-wide {
  grid-column: 1 / -1;
}

.pf-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.pf-saved {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--fc-green-ink);
  font-size: 14px;
  font-weight: 600;
}

.pf-saved svg {
  flex: none;
}

.pf-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 0;
}

.pf-row > div {
  min-width: 0;
}

.pf-row h3 {
  color: var(--fc-muted);
  font-size: 14px;
  font-weight: 400;
}

.pf-row p {
  overflow-wrap: anywhere;
  font-size: 15px;
}

.pf-row:first-of-type p {
  font-weight: 600;
}

.pf-row .fc-link {
  flex: none;
}

/* The password row, below whatever the email part is showing. */
.pf-row ~ .pf-row {
  padding-bottom: 0;
  border-top: 1px solid var(--fc-line);
}

.pf-email {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 18px;
  padding: 18px;
  border-radius: 14px;
  background: var(--fc-page);
}

.pf-email > p {
  overflow-wrap: anywhere;
  font-size: 15px;
}

.pf-code {
  max-width: 160px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.2em;
}

.pf-row + .pf-saved {
  margin-bottom: 18px;
}

.pf-cols .fc-alert {
  margin-top: 14px;
}

@media (max-width: 960px) {
  .pf-cols {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .pf-head h1 {
    font-size: 24px;
  }

  .pf-form {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
