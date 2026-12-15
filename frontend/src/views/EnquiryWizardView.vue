<script setup>
import { computed, reactive, ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PortalLayout from '@/components/PortalLayout.vue'
import { createEnquiry, getApiErrorMessage, getEnquiry, resendEnquiryMobileOtp, saveEnquiry, sendEnquiryMobileOtp, submitEnquiry, verifyEnquiryMobileOtp } from '@/services/api'
import { isVerifiedForMobile, normalizeMobile, resolveStep0NextAction, resolveStep1State } from '@/services/enquiryVerification'
import { logoutCustomerSession, readMinimalEnquiryDraft, saveMinimalEnquiryDraft } from '@/services/session'

const route = useRoute()
const router = useRouter()

const steps = [
  'Loan need', 'Verify and consent', 'About you', 'KYC (DigiLocker)', 'Work and income',
  'Property', 'Co-applicants', 'Documents', 'Eligibility and lender', 'Review and submit', 'Submitted',
]
const currentStep = ref(0)
const enquiryId = ref(route.query.id ? String(route.query.id) : '')
const saving = ref(false)
const saveMessage = ref('Your progress saves as you go.')
const saveError = ref('')
const formError = ref('')
const loggingOut = ref(false)
const logoutError = ref('')
const submitComplete = ref(false)
const uploadedFiles = ref([])
const otpCode = ref('')
const otpSent = ref(false)
const verifiedMobile = ref('')
const lastOtpMobile = ref('')
const SAVE_DEBOUNCE_MS = 2000
let saveTimer = null
let isUnmounted = false
let isLoggingOut = false
let hydrating = false
let persistQueue = Promise.resolve()
const products = [
  { name: 'Home loan', detail: 'Buy, build or extend a home' },
  { name: 'Loan against property', detail: 'Borrow against a property you own' },
  { name: 'Balance transfer', detail: 'Move your home loan, add a top-up' },
  { name: 'Personal loan', detail: 'Unsecured, quick disbursal' },
  { name: 'Business loan', detail: 'Term loan for your business' },
  { name: 'Working capital', detail: 'Cash credit or overdraft' },
  { name: 'Vehicle loan', detail: 'New or used car or two-wheeler' },
  { name: 'Gold loan', detail: 'Against gold jewellery' },
  { name: 'Education loan', detail: 'Study in India or abroad' },
]
const form = reactive({
  product: 'Home loan', amount: '50', tenure: '20', city: '', mobile: '', referral: '',
  firstName: '', lastName: '', email: '', employment: '', employer: '', income: '',
  propertyName: '', propertyValue: '', coApplicant: '', documents: '', lender: '',
  consent: false, confirmed: false, phoneVerified: false,
})

const stepFields = {
  1: [],
  2: [
    { key: 'firstName', label: 'First name', placeholder: 'As on PAN card' },
    { key: 'lastName', label: 'Last name', placeholder: 'As on PAN card' },
    { key: 'email', label: 'Email address', placeholder: 'you@example.com', type: 'email' },
  ],
  3: [{ key: 'documents', label: 'PAN number', placeholder: 'Enter your PAN' }],
  4: [
    { key: 'employment', label: 'Employment type', placeholder: 'Salaried or self-employed' },
    { key: 'employer', label: 'Employer or business name', placeholder: 'Organisation name' },
    { key: 'income', label: 'Monthly net income (₹)', placeholder: 'e.g. 118000', type: 'number' },
  ],
  5: [
    { key: 'propertyName', label: 'Property or project name', placeholder: 'e.g. Sea View Residency' },
    { key: 'propertyValue', label: 'Property value (₹)', placeholder: 'e.g. 8500000', type: 'number' },
  ],
  6: [{ key: 'coApplicant', label: 'Co-applicant name (optional)', placeholder: 'Add a co-applicant' }],
  7: [],
  8: [{ key: 'lender', label: 'Preferred lender (optional)', placeholder: 'Choose a lender' }],
  9: [],
  10: [],
}

const activeFields = computed(() => stepFields[currentStep.value] || [])
const requiresProperty = computed(() => ['Home loan', 'Loan against property', 'Balance transfer'].includes(form.product))
const isMobileVerified = computed(() => isVerifiedForMobile({
  phoneVerified: form.phoneVerified,
  mobile: form.mobile,
  verifiedMobile: verifiedMobile.value,
}))
const step0Action = computed(() => resolveStep0NextAction({
  phoneVerified: form.phoneVerified,
  mobile: form.mobile,
  verifiedMobile: verifiedMobile.value,
  consent: form.consent,
}))
const step1State = computed(() => resolveStep1State({
  phoneVerified: form.phoneVerified,
  mobile: form.mobile,
  verifiedMobile: verifiedMobile.value,
  otpSent: otpSent.value,
}))
const progressPercent = computed(() => {
  if (currentStep.value >= 10) return 100
  const partial = stepCompletion(currentStep.value)
  return Math.min(100, Math.round(((currentStep.value + partial) / 10) * 100))
})
const monthlyEmi = computed(() => {
  const principal = (Number(form.amount) || 0) * 100000
  const months = (Number(form.tenure) || 1) * 12
  const rate = 0.084 / 12
  const payment = principal && months ? principal * rate * (1 + rate) ** months / ((1 + rate) ** months - 1) : 0
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(payment)
})

function stepCompletion(index) {
  if (index === 0) {
    const required = [form.product, form.amount, form.tenure, form.city, form.mobile]
    const completed = required.filter(value => String(value ?? '').trim()).length
    return completed / required.length
  }
  if (index === 1) return (Number(form.consent) + Number(form.phoneVerified)) / 2
  if (index === 5 && !requiresProperty.value) return 1
  if (index === 9) return form.confirmed ? 1 : 0
  if (index === 7) return Math.min(1, uploadedFiles.value.length / 3)
  const fields = stepFields[index] || []
  if (!fields.length) return 0
  return fields.filter(field => String(form[field.key] ?? '').trim()).length / fields.length
}

function validateCurrentStep() {
  formError.value = ''
  if (currentStep.value === 0) {
    if (!form.product || Number(form.amount) <= 0 || Number(form.tenure) < 1 || !form.city.trim() || !/^\d{10}$/.test(normalizeMobile(form.mobile))) {
      formError.value = 'Choose a loan, enter an amount and tenure, and add a city and valid 10-digit mobile number.'
      return false
    }
  } else if (currentStep.value === 1) {
    if (!form.consent) {
      formError.value = 'Please give consent to continue.'
      return false
    }
    if (!isMobileVerified.value && !/^\d{6}$/.test(otpCode.value)) {
      formError.value = 'Enter the six-digit verification code.'
      return false
    }
  } else if (currentStep.value === 2 && (!form.firstName.trim() || !form.lastName.trim() || !/^\S+@\S+\.\S+$/.test(form.email))) {
    formError.value = 'Enter your first name, last name and a valid email address.'
    return false
  } else if (currentStep.value === 3 && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(form.documents.trim())) {
    formError.value = 'Enter a valid PAN number to continue.'
    return false
  } else if (currentStep.value === 4 && (!form.employment.trim() || !form.employer.trim() || Number(form.income) <= 0)) {
    formError.value = 'Enter your employment type, employer and monthly income.'
    return false
  } else if (currentStep.value === 5 && requiresProperty.value && (!form.propertyName.trim() || Number(form.propertyValue) <= 0)) {
    formError.value = 'Enter the property or project name and its value.'
    return false
  } else if (currentStep.value === 7 && uploadedFiles.value.length === 0) {
    formError.value = 'Upload at least one supporting document to continue.'
    return false
  } else if (currentStep.value === 9 && !form.confirmed) {
    formError.value = 'Please confirm the details before submitting.'
    return false
  }
  return true
}

function cancelPendingSave() {
  clearTimeout(saveTimer)
  saveTimer = null
}

function serializeFormSnapshot() {
  return JSON.stringify({ ...form })
}

function serializeDocumentsSnapshot() {
  return JSON.stringify(
    uploadedFiles.value.map(file => ({
      name: file.name,
      type: file.type,
      size: file.size,
      dataUrl: file.dataUrl,
    }))
  )
}

let lastSavedFormSnapshot = serializeFormSnapshot()
let lastSavedStep = 0
let lastSavedDocumentsSnapshot = serializeDocumentsSnapshot()

function markSnapshotSaved({
  formSnapshot = serializeFormSnapshot(),
  step = currentStep.value,
  documentsSnapshot = serializeDocumentsSnapshot(),
} = {}) {
  lastSavedFormSnapshot = formSnapshot
  lastSavedStep = step
  lastSavedDocumentsSnapshot = documentsSnapshot
}

function hasUnsavedChanges() {
  return (
    serializeFormSnapshot() !== lastSavedFormSnapshot ||
    currentStep.value !== lastSavedStep ||
    serializeDocumentsSnapshot() !== lastSavedDocumentsSnapshot
  )
}

function persistEnquiry({ createIfMissing = false } = {}) {
  cancelPendingSave()
  persistQueue = persistQueue.catch(() => {}).then(async () => {
    cancelPendingSave()
    if (isUnmounted || isLoggingOut) return null
    if (submitComplete.value) return { id: enquiryId.value }
    if (enquiryId.value && !hasUnsavedChanges()) {
      return { id: enquiryId.value }
    }
    if (!enquiryId.value && !createIfMissing && !hasUnsavedChanges()) {
      return null
    }
    saving.value = true
    saveError.value = ''
    saveMessage.value = 'Saving your enquiry…'
    const formSnapshot = serializeFormSnapshot()
    const stepSnapshot = currentStep.value
    const docsSnapshot = serializeDocumentsSnapshot()
    const includeDocuments = !enquiryId.value
      ? uploadedFiles.value.length > 0
      : docsSnapshot !== lastSavedDocumentsSnapshot
    const payload = {
      formData: JSON.parse(formSnapshot),
      currentStep: stepSnapshot,
    }
    if (includeDocuments) {
      payload.documents = uploadedFiles.value
    }
    try {
      const saved = enquiryId.value
        ? await saveEnquiry(enquiryId.value, payload)
        : await createEnquiry(payload)
      if (isUnmounted || isLoggingOut) return saved
      enquiryId.value = String(saved.id)
      markSnapshotSaved({
        formSnapshot,
        step: stepSnapshot,
        documentsSnapshot: includeDocuments ? docsSnapshot : lastSavedDocumentsSnapshot,
      })
      saveMessage.value = 'Saved just now'
      if (String(route.query.id || '') !== enquiryId.value) {
        router.replace({ query: { ...route.query, id: enquiryId.value } })
      }
      saveMinimalEnquiryDraft({ id: enquiryId.value, currentStep: currentStep.value })
      return saved
    } catch (error) {
      saveError.value = getApiErrorMessage(error, 'Could not save to FinConnect. Keep this page open and try saving again.')
      saveMessage.value = 'Not saved to account'
      throw error
    } finally {
      saving.value = false
    }
  })
  return persistQueue
}

function scheduleSave() {
  if (hydrating || isUnmounted || isLoggingOut || submitComplete.value) return
  if (!hasUnsavedChanges()) {
    cancelPendingSave()
    return
  }
  saveError.value = ''
  if (enquiryId.value) {
    saveMinimalEnquiryDraft({ id: enquiryId.value, currentStep: currentStep.value })
  }
  saveMessage.value = 'Unsaved changes'
  cancelPendingSave()
  saveTimer = setTimeout(() => { persistEnquiry().catch(() => {}) }, SAVE_DEBOUNCE_MS)
}

async function restoreDraft(saved = readMinimalEnquiryDraft()) {
  const targetId = route.query.id ? String(route.query.id) : (route.query.resume === '1' && saved?.id ? saved.id : '')

  if (targetId) {
    try {
      const record = await getEnquiry(targetId)
      hydrating = true
      enquiryId.value = String(record.id)
      Object.assign(form, record.formData || {})
      uploadedFiles.value = record.documents || []
      submitComplete.value = record.status !== 'draft'
      if (submitComplete.value) {
        currentStep.value = 10
        saveMessage.value = 'Enquiry submitted'
      } else {
        currentStep.value = record.currentStep ?? 0
        if (route.query.edit !== undefined) {
          const editStepBySection = [0, 2, 3, 4, 5, 6, 7, 8]
          currentStep.value = editStepBySection[Number(route.query.edit)] ?? 0
        }
        saveMessage.value = 'Saved to your account'
      }
      verifiedMobile.value = record.formData?.phoneVerified === true ? normalizeMobile(record.formData.mobile) : ''
      otpSent.value = false
      lastOtpMobile.value = ''
      markSnapshotSaved({
        formSnapshot: serializeFormSnapshot(),
        step: currentStep.value,
        documentsSnapshot: serializeDocumentsSnapshot(),
      })
      await nextTick()
      hydrating = false
    } catch (error) {
      hydrating = false
      if (error.response?.status === 401) {
        router.replace({ name: 'Login', query: { redirect: route.fullPath } })
        return
      }
      saveError.value = getApiErrorMessage(error, 'Could not load this enquiry.')
    }
    return
  }

  if (route.query.edit !== undefined) {
    hydrating = true
    const editStepBySection = [0, 2, 3, 4, 5, 6, 7, 8]
    currentStep.value = editStepBySection[Number(route.query.edit)] ?? 0
    markSnapshotSaved()
    await nextTick()
    hydrating = false
  }
}

async function nextStep() {
  if (currentStep.value === 0) {
    if (!validateCurrentStep()) return
    if (step0Action.value.action === 'continue') {
      currentStep.value = step0Action.value.nextStep
      await persistEnquiry().catch(() => {})
      if (route.query.edit !== undefined && enquiryId.value) {
        await router.replace({ query: { id: enquiryId.value } })
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    await sendMobileCode()
    return
  }
  if (currentStep.value === 1) {
    if (step1State.value.mode === 'verified') {
      if (!validateCurrentStep()) return
      currentStep.value = 2
      await persistEnquiry().catch(() => {})
      if (route.query.edit !== undefined && enquiryId.value) {
        await router.replace({ query: { id: enquiryId.value } })
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (step1State.value.mode === 'needs_otp') {
      await sendMobileCode()
      return
    }
    await verifyMobileCode()
    return
  }
  if (!validateCurrentStep()) return
  if (currentStep.value === 9) {
    try {
      const saved = await persistEnquiry({ createIfMissing: true })
      const targetId = saved?.id || enquiryId.value
      const submitted = await submitEnquiry(targetId)
      cancelPendingSave()
      hydrating = true
      submitComplete.value = true
      currentStep.value = 10
      markSnapshotSaved()
      await nextTick()
      hydrating = false
      saveMessage.value = 'Enquiry submitted'
      saveMinimalEnquiryDraft({ id: submitted.id, currentStep: 10 })
    } catch (error) {
      hydrating = false
      formError.value = getApiErrorMessage(error, 'Unable to submit the enquiry. Please try again.')
      return
    }
  } else if (currentStep.value < steps.length - 1) {
    currentStep.value += 1
    await persistEnquiry().catch(() => {})
  }
  if (route.query.edit !== undefined && enquiryId.value) {
    await router.replace({ query: { id: enquiryId.value } })
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function sendMobileCode() {
  if (!/^\d{10}$/.test(normalizeMobile(form.mobile))) {
    formError.value = 'Enter a valid 10-digit mobile number first.'
    return
  }
  if (currentStep.value === 0 && !validateCurrentStep()) return
  formError.value = ''
  try {
    const saved = await persistEnquiry({ createIfMissing: true })
    const result = await sendEnquiryMobileOtp(saved.id)
    if (result.alreadyVerified) {
      hydrating = true
      form.phoneVerified = true
      verifiedMobile.value = normalizeMobile(form.mobile)
      otpSent.value = false
      lastOtpMobile.value = ''
      await nextTick()
      hydrating = false
      currentStep.value = form.consent ? 2 : 1
      await persistEnquiry()
      saveMessage.value = result.message
      return
    }
    otpSent.value = true
    lastOtpMobile.value = normalizeMobile(form.mobile)
    currentStep.value = 1
    await persistEnquiry()
    saveMessage.value = result.message
  } catch (error) {
    hydrating = false
    formError.value = getApiErrorMessage(error, 'Unable to send the verification code.')
  }
}

async function verifyMobileCode() {
  if (!validateCurrentStep()) return
  formError.value = ''
  try {
    const result = await verifyEnquiryMobileOtp(enquiryId.value, otpCode.value)
    const currentConsent = form.consent
    hydrating = true
    Object.assign(form, result.enquiry.formData || {}, {
      phoneVerified: true,
      consent: currentConsent || Boolean(result.enquiry.formData?.consent),
    })
    verifiedMobile.value = normalizeMobile(form.mobile)
    otpSent.value = false
    lastOtpMobile.value = ''
    otpCode.value = ''
    await nextTick()
    hydrating = false
    currentStep.value = 2
    await persistEnquiry()
  } catch (error) {
    hydrating = false
    formError.value = getApiErrorMessage(error, 'Unable to verify the code.')
  }
}

async function resendMobileCode() {
  formError.value = ''
  try {
    const result = await resendEnquiryMobileOtp(enquiryId.value)
    otpSent.value = true
    saveMessage.value = result.message
  } catch (error) {
    formError.value = getApiErrorMessage(error, 'Unable to resend the verification code.')
  }
}

async function previousStep() {
  if (currentStep.value > 0 && !submitComplete.value) {
    currentStep.value -= 1
    await persistEnquiry().catch(() => {})
  }
}

async function goToStep(index) {
  if (index === currentStep.value || index > currentStep.value || submitComplete.value) return
  currentStep.value = index
  await persistEnquiry().catch(() => {})
}

async function saveAndExit() {
  if (!submitComplete.value) {
    await persistEnquiry().catch(() => {})
  }
  router.push({ name: 'CustomerDashboard' })
}

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  isLoggingOut = true
  logoutError.value = ''
  cancelPendingSave()
  try {
    const result = await logoutCustomerSession({
      router,
      beforeLogout: cancelPendingSave,
    })
    if (!result.ok) {
      isLoggingOut = false
      logoutError.value = result.message
    }
  } finally {
    loggingOut.value = false
  }
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
    reader.readAsDataURL(file)
  })
}

async function addDocuments(event) {
  if (submitComplete.value) return
  formError.value = ''
  const selected = Array.from(event.target.files || [])
  event.target.value = ''
  const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
  const totalSize = uploadedFiles.value.reduce((sum, file) => sum + file.size, 0) + selected.reduce((sum, file) => sum + file.size, 0)
  if (selected.some(file => !allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) || totalSize > 5 * 1024 * 1024) {
    formError.value = 'Choose PDF, PNG, JPEG or WebP files with 5 MB total size or less.'
    return
  }
  try {
    const additions = await Promise.all(selected.map(async file => ({
      name: file.name,
      type: file.type,
      size: file.size,
      dataUrl: await readFile(file),
    })))
    uploadedFiles.value = [...uploadedFiles.value, ...additions]
    if (enquiryId.value) {
      await persistEnquiry()
    } else {
      scheduleSave()
    }
  } catch (error) {
    formError.value = error.message || 'The selected files could not be attached.'
  }
}

watch(() => form.mobile, (value) => {
  if (hydrating) return
  const normalized = normalizeMobile(value)
  if (verifiedMobile.value && normalized !== verifiedMobile.value) {
    form.phoneVerified = false
    verifiedMobile.value = ''
    otpSent.value = false
    lastOtpMobile.value = ''
    otpCode.value = ''
  } else if (!isMobileVerified.value && otpSent.value && normalized !== lastOtpMobile.value) {
    otpSent.value = false
    lastOtpMobile.value = ''
    otpCode.value = ''
  }
})
watch(form, scheduleSave, { deep: true })
onMounted(async () => {
  const savedDraft = readMinimalEnquiryDraft()
  if (route.query.resume === '1' || route.query.edit || route.query.id) {
    await restoreDraft(savedDraft)
  } else {
    hydrating = true
    if (products.some(item => item.name === route.query.product)) form.product = String(route.query.product)
    if (route.query.amount && Number(route.query.amount) > 0) form.amount = String(route.query.amount)
    if (route.query.tenure && Number(route.query.tenure) > 0) form.tenure = String(route.query.tenure)
    markSnapshotSaved()
    await nextTick()
    hydrating = false
  }
})

onBeforeUnmount(() => {
  isUnmounted = true
  cancelPendingSave()
})
</script>

<template>
  <PortalLayout context="Loan enquiry" home-to="/dashboard">
    <template #actions>
      <button v-if="!submitComplete" type="button" class="fc-btn fc-btn--secondary" @click="saveAndExit">Save and resume later</button>
      <RouterLink to="/dashboard" class="fc-btn fc-btn--secondary">My enquiries</RouterLink>
      <button type="button" class="fc-btn fc-btn--secondary" :disabled="loggingOut" @click="handleLogout">
        {{ loggingOut ? 'Logging out…' : 'Log out' }}
      </button>
    </template>

    <template #nav>
      <div class="fc-nav__summary">
        <span class="fc-note">APPLYING FOR</span>
        <strong class="fc-nav__summary-title">{{ form.product }}</strong>
        <span class="fc-nav__summary-meta">₹{{ form.amount || '0' }} lakh · {{ form.tenure || '0' }} years</span>
      </div>
      <ol class="fc-pstep-list enquiry-steps">
        <li v-for="(step, index) in steps" :key="step">
          <button type="button" class="fc-pstep" :class="{ 'is-current': currentStep === index, 'is-done': currentStep > index || (currentStep === index && stepCompletion(index) === 1) }" :disabled="index > currentStep || submitComplete" @click="goToStep(index)">
            <span class="fc-pstep__dot">{{ index + 1 }}</span><span class="fc-pstep__text"><span class="fc-pstep__title">{{ step }}</span></span>
          </button>
        </li>
      </ol>
      <p class="fc-note enquiry-save-note">Your progress saves as you go. Steps change with the product you choose.</p>
    </template>

    <div class="enquiry-form">
      <div class="enquiry-progress-status">
        <div class="enquiry-progress-status__labels"><span>{{ progressPercent }}% complete</span><span>{{ saveMessage }}</span></div>
        <div class="fc-progress" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100" :aria-label="`Enquiry ${progressPercent}% complete`"><span :style="{ width: `${progressPercent}%` }"></span></div>
      </div>
      <div v-if="logoutError" class="fc-alert fc-alert--error" role="alert">{{ logoutError }}</div>
      <div v-if="saveError" class="fc-alert fc-alert--error" role="alert">{{ saveError }}</div>
      <div v-if="formError" class="fc-alert fc-alert--error" role="alert">{{ formError }}</div>
      <div class="fc-kicker">STEP {{ currentStep + 1 }} OF {{ steps.length }}</div>
      <h1 class="fc-h1">{{ currentStep === 0 ? 'What do you need the loan for?' : steps[currentStep] }}</h1>
      <p class="fc-lead">{{ currentStep === 0 ? 'Pick a product. The steps on the left change to match it.' : 'Add your details to keep your enquiry moving. You can save and come back at any time.' }}</p>

      <div v-if="currentStep === 0" class="fc-stack-m enquiry-first-step">
        <div class="enquiry-products">
          <button v-for="item in products" :key="item.name" type="button" class="fc-tile enquiry-product" :class="{ 'is-on': form.product === item.name }" @click="form.product = item.name">
            <strong>{{ item.name }}</strong><span>{{ item.detail }}</span>
          </button>
        </div>
        <div class="fc-grid-3">
          <div class="fc-field"><label class="fc-label" for="enquiry-amount">Loan amount (₹ lakh)</label><input id="enquiry-amount" v-model="form.amount" class="fc-input" type="number" min="1"></div>
          <div class="fc-field"><label class="fc-label" for="enquiry-tenure">Tenure (years)</label><input id="enquiry-tenure" v-model="form.tenure" class="fc-input" type="number" min="1" max="30"></div>
          <div class="fc-field"><label class="fc-label" for="enquiry-city">City or PIN code</label><input id="enquiry-city" v-model="form.city" class="fc-input" placeholder="e.g. 400703"></div>
          <div class="fc-field"><label class="fc-label" for="enquiry-mobile">Mobile number</label><input id="enquiry-mobile" v-model="form.mobile" class="fc-input" inputmode="numeric" autocomplete="tel-national" placeholder="10-digit mobile"><small class="fc-note">India country code +91 is used for SMS verification.</small></div>
          <div class="fc-field"><label class="fc-label" for="enquiry-referral">Referral or partner code (optional)</label><input id="enquiry-referral" v-model="form.referral" class="fc-input" placeholder="Enter partner code"></div>
        </div>
        <div class="enquiry-emi"><span>Indicative EMI at 8.40% (sample) for {{ form.tenure || 0 }} years</span><strong>{{ monthlyEmi }} a month</strong></div>
      </div>

      <div v-else-if="currentStep === 9" class="fc-stack-m enquiry-step-content">
        <div class="fc-card fc-card--soft fc-stack-s">
          <strong>Review your enquiry</strong>
          <p>{{ form.product }} · ₹{{ form.amount }} lakh · {{ form.tenure }} years</p>
          <p>{{ form.city || 'City not added' }} · {{ form.mobile || 'Mobile not added' }}</p>
          <p>Indicative EMI: {{ monthlyEmi }} a month</p>
        </div>
        <label class="fc-check"><input v-model="form.confirmed" type="checkbox"><span>I confirm these details are accurate and agree to the terms of this enquiry.</span></label>
      </div>
      <div v-else-if="currentStep < 9" class="fc-stack-m enquiry-step-content">
        <div
          v-if="currentStep === 1"
          class="fc-alert"
          :class="step1State.mode === 'verified' ? 'fc-alert--success' : 'fc-alert--info'"
          :role="step1State.mode === 'verified' ? 'status' : undefined"
        >
          <p>{{ step1State.notice }}</p>
        </div>
        <label v-for="field in activeFields" :key="field.key" v-show="currentStep !== 5 || requiresProperty" class="fc-field">
          <span class="fc-label">{{ field.label }}</span>
          <input v-model="form[field.key]" class="fc-input" :type="field.type || 'text'" :placeholder="field.placeholder">
        </label>
        <div v-if="currentStep === 5 && !requiresProperty" class="fc-card fc-card--soft"><strong>No property details needed</strong><p>This loan product can continue without property information.</p></div>
        <label v-if="currentStep === 1 && step1State.showCodeField" class="fc-field"><span class="fc-label">Six-digit verification code</span><input v-model="otpCode" class="fc-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="Enter the code sent by SMS"></label>
        <label v-if="currentStep === 1" class="fc-check"><input v-model="form.consent" type="checkbox"><span>I agree to be contacted about this enquiry and consent to verification.</span></label>
        <button v-if="currentStep === 1 && step1State.showResendButton" type="button" class="fc-link enquiry-resend" @click="resendMobileCode">Resend code</button>
        <div v-if="currentStep === 3" class="fc-alert fc-alert--info"><p>Enter the PAN associated with your DigiLocker identity. Your advisor can confirm the KYC result as the application is reviewed.</p></div>
        <div v-if="currentStep === 7" class="fc-empty-state"><strong>Upload supporting documents</strong><p>PDF, PNG, JPEG or WebP files · 5 MB total maximum</p><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple aria-label="Choose supporting documents" @change="addDocuments"><ul v-if="uploadedFiles.length"><li v-for="file in uploadedFiles" :key="file.name"><a :href="file.dataUrl" :download="file.name">{{ file.name }}</a> · {{ Math.ceil(file.size / 1024) }} KB</li></ul></div>
      </div>
      <div v-else class="fc-stack-m enquiry-step-content">
        <div class="fc-card fc-card--soft fc-stack-s"><strong>{{ submitComplete ? 'Your enquiry has been submitted' : 'Your enquiry is ready to submit' }}</strong><p>{{ submitComplete ? 'Your application is now in your enquiries. Contact your advisor to change submitted details.' : 'Review your loan request and contact details before sending it to a lending partner.' }}</p><p><b>{{ form.product }}</b> · ₹{{ form.amount }} lakh · {{ form.tenure }} years</p></div>
      </div>

      <footer class="fc-form-foot enquiry-form-foot">
        <button v-if="currentStep > 0 && currentStep < 10 && !submitComplete" type="button" class="fc-btn fc-btn--secondary" @click="previousStep">Back</button>
        <span class="fc-note">Step {{ currentStep + 1 }} of {{ steps.length }}</span>
        <button type="button" class="fc-btn" :disabled="saving" @click="currentStep === 10 ? saveAndExit() : nextStep()">{{ currentStep === 0 ? step0Action.buttonLabel : currentStep === 1 ? step1State.buttonLabel : currentStep === 9 ? 'Submit enquiry' : currentStep === 10 ? 'Back to my enquiries' : 'Continue' }}</button>
      </footer>
    </div>
  </PortalLayout>
</template>

<style scoped>
.enquiry-steps { margin-top: 18px; }
.enquiry-steps .fc-pstep {
  color: var(--fc-ink-2);
}
.enquiry-steps .fc-pstep:disabled {
  opacity: 1;
}
.enquiry-steps .fc-pstep__dot {
  border-color: var(--fc-field-line);
  color: var(--fc-ink-2);
  background: #fff;
}
.enquiry-steps .fc-pstep.is-current {
  color: var(--fc-blue-deep);
  background: var(--fc-blue-soft);
}
.enquiry-steps .fc-pstep.is-current .fc-pstep__dot {
  border-color: var(--fc-blue);
  color: #fff;
  background: var(--fc-blue);
}
.enquiry-steps .fc-pstep.is-done {
  color: var(--fc-green-ink);
}
.enquiry-steps .fc-pstep.is-done .fc-pstep__dot {
  border-color: var(--fc-green);
  color: #fff;
  background: var(--fc-green);
}
.enquiry-save-note { margin: auto 10px 0; line-height: 1.5; }
.enquiry-form { display: flex; flex-direction: column; gap: 12px; }
.enquiry-progress-status { display: grid; gap: 7px; margin-bottom: 6px; }
.enquiry-progress-status__labels { display: flex; justify-content: space-between; gap: 12px; color: var(--fc-muted); font-size: 12px; }
.enquiry-form .fc-lead { margin: -6px 0 14px; }
.enquiry-products { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.enquiry-product { display: flex; flex-direction: column; align-items: flex-start; gap: 5px; min-height: 86px; text-align: left; }
.enquiry-product strong { color: var(--fc-ink); font-size: 14px; }
.enquiry-product span { color: var(--fc-muted); font-size: 13px; line-height: 1.35; }
.enquiry-form .fc-grid-3 { margin-top: 4px; }
.enquiry-emi { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 16px; border-radius: 10px; color: var(--fc-blue-deep); background: var(--fc-blue-soft); }
.enquiry-emi strong { font-family: var(--fc-display); font-size: 20px; }
.enquiry-step-content { max-width: 620px; min-height: 220px; }
.enquiry-form-foot { margin-top: 18px; }
.enquiry-resend { align-self: flex-start; padding: 0; border: 0; background: transparent; font-size: 14px; }
.fc-check { display: flex; align-items: flex-start; gap: 10px; color: var(--fc-ink-2); font-size: 14px; line-height: 1.5; }
.fc-check input { margin-top: 3px; accent-color: var(--fc-blue); }
.fc-empty-state { display: grid; gap: 8px; padding: 18px; border: 1px dashed var(--fc-field-line); border-radius: 12px; }
.fc-empty-state p { margin: 0; color: var(--fc-muted); }
@media (max-width: 700px) { .enquiry-products { grid-template-columns: repeat(2, minmax(0, 1fr)); } .enquiry-emi { align-items: flex-start; flex-direction: column; } }
</style>
