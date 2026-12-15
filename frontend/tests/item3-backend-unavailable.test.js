import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

import { BackendNotAvailableError, getApiErrorMessage } from '../src/services/api.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const viewsDir = path.resolve(__dirname, '../src/views')

test('BackendNotAvailableError preserves its specific message through getApiErrorMessage and across all 6 portal views', async () => {
  const questionsErr = new BackendNotAvailableError(
    'Security questions lookup',
    'dsa_loan customer security questions API'
  )
  const captchaErr = new BackendNotAvailableError(
    'Customer registration CAPTCHA',
    'dsa_loan guest CAPTCHA endpoint'
  )
  const enquiriesErr = new BackendNotAvailableError(
    'Customer enquiry list',
    'dsa_loan customer enquiry list method'
  )

  assert.equal(
    getApiErrorMessage(questionsErr, 'Unable to load security questions.'),
    questionsErr.message
  )
  assert.notEqual(
    getApiErrorMessage(questionsErr, 'Unable to load security questions.'),
    'Unable to load security questions.'
  )
  assert.equal(
    getApiErrorMessage(captchaErr, 'Unable to load CAPTCHA. Check your connection and try again.'),
    captchaErr.message
  )
  assert.equal(
    getApiErrorMessage(enquiriesErr, 'We could not load your enquiries. Retry when the backend is available.'),
    enquiriesErr.message
  )

  // Verify Express network-offline fallback behavior stays unchanged when there is no error.response
  assert.equal(
    getApiErrorMessage(new Error('Network Error'), 'We could not reach FinConnect. Check your connection and try again.'),
    'We could not reach FinConnect. Check your connection and try again.'
  )

  const [
    registerSrc,
    verifyRegSrc,
    forgotSrc,
    wizardSrc,
    detailsSrc,
    dashboardSrc,
  ] = await Promise.all([
    fs.readFile(path.join(viewsDir, 'RegisterView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'VerifyRegistrationOtpView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'ForgotPasswordView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'EnquiryWizardView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'EnquiryDetailsView.vue'), 'utf8'),
    fs.readFile(path.join(viewsDir, 'CustomerDashboardView.vue'), 'utf8'),
  ])

  for (const [name, src] of [
    ['RegisterView', registerSrc],
    ['VerifyRegistrationOtpView', verifyRegSrc],
    ['ForgotPasswordView', forgotSrc],
    ['EnquiryWizardView', wizardSrc],
    ['EnquiryDetailsView', detailsSrc],
    ['CustomerDashboardView', dashboardSrc],
  ]) {
    assert.match(src, /getApiErrorMessage\(/, `${name} must use getApiErrorMessage`)
  }

  // RegisterView must not fall back to raw error.response?.data?.message || '...'
  assert.doesNotMatch(registerSrc, /error\.response\?\.data\?\.message\s*\|\|/)
  // CustomerDashboardView loadError must go through getApiErrorMessage even when !error.response
  assert.match(dashboardSrc, /loadError\.value\s*=\s*getApiErrorMessage\(/)
  assert.match(dashboardSrc, /enquiryError\.value\s*=\s*error\.response\?\.status\s*===\s*404[\s\S]*getApiErrorMessage\(error/)
})

test('RegisterView renders BackendNotAvailableError messages and hides Try again / CAPTCHA refresh buttons', async () => {
  const registerPath = path.join(viewsDir, 'RegisterView.vue')
  const source = await fs.readFile(registerPath, 'utf8')
  const { descriptor } = parse(source)
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: registerPath,
    id: 'register-unavailable-test',
  })
  assert.equal(compiled.errors.length, 0)

  const vueModule = await import('vue')
  const renderFn = new Function(
    'require',
    `${compiled.code.replace(/import \{([^}]+)\} from ["']vue["'];?/g, (_, names) => `const {${names.replace(/\s+as\s+/g, ': ')}} = require("vue");`).replace(/export function render/, 'return function render')}`
  )((id) => {
    if (id === 'vue') return vueModule
    throw new Error(`Unexpected import ${id}`)
  })

  const Stub = defineComponent({ template: '<div><slot /><slot name="companion" /><slot name="actions" /></div>' })

  async function renderRegister(state) {
    const Comp = defineComponent({
      components: {
        AuthShell: Stub,
        PasswordStrength: Stub,
        RouterLink: Stub,
        Check: Stub,
        CircleAlert: Stub,
        CircleCheck: Stub,
        Eye: Stub,
        EyeOff: Stub,
        LoaderCircle: Stub,
        RefreshCw: Stub,
        TriangleAlert: Stub,
        UserRound: Stub,
      },
      data: () => state,
      methods: {
        stepStatus: () => 'current',
        goToStep: () => {},
        handleSubmit: () => {},
        describedBy: () => undefined,
        errorId: f => `${f}-error`,
        clearFieldError: () => {},
        countryFlag: () => '🇮🇳',
        loadSecurityQuestions: () => {},
        isQuestionSelected: () => false,
        questionText: () => 'Not selected',
        handleCaptchaRefreshClick: () => {},
        goBack: () => {},
        goNext: () => {},
        verifyRegistrationOtp: () => {},
        closePopup: () => {},
        openPopup: () => {},
        handlePopupAction: () => {},
      },
      render: renderFn,
    })
    return renderToString(createSSRApp(Comp))
  }

  const baseData = {
    STEPS: [
      { key: 'personal', title: 'Personal', description: '', tip: '' },
      { key: 'credentials', title: 'Login', description: '', tip: '' },
      { key: 'recovery', title: 'Recovery', description: '', tip: '' },
      { key: 'verify', title: 'Review', description: '', tip: '' },
    ],
    step: { key: 'recovery', title: 'Security questions', description: '', tip: '' },
    currentStep: 2,
    isLastStep: false,
    submitDisabled: false,
    completion: 50,
    registrationComplete: false,
    loading: false,
    shaking: false,
    showPassword: false,
    showConfirmPassword: false,
    errorMessage: '',
    successMessage: '',
    questionsLoading: false,
    questionsError: '',
    questionsBackendUnavailable: false,
    captchaLoading: false,
    captchaImage: '',
    captchaError: '',
    captchaBackendUnavailable: false,
    securityQuestions: [],
    fieldErrors: {},
    form: {
      firstName: '',
      lastName: '',
      email: '',
      username: '',
      password: '',
      confirmPassword: '',
      securityAnswers: [{ questionId: '', answer: '' }],
      captchaAnswer: '',
    },
    countryOptions: [{ code: 'IN', name: 'India', dialCode: '+91' }],
    selectedCountry: 'IN',
    selectedCountryDetails: { name: 'India', dialCode: '+91' },
    phoneNationalNumber: '',
    displayPhoneNumber: '',
    passwordsMatch: false,
    showPopup: false,
    popupTitle: '',
    popupMessage: '',
    popupType: 'info',
  }

  const retryVisibleHtml = await renderRegister({
    ...baseData,
    questionsError: 'Unable to load security questions.',
    questionsBackendUnavailable: false,
    captchaError: 'Unable to load CAPTCHA. Check your connection and try again.',
    captchaBackendUnavailable: false,
  })
  assert.match(retryVisibleHtml, />Try again</)
  assert.match(retryVisibleHtml, /Get a new picture/)

  const qErr = new BackendNotAvailableError('Security questions lookup', 'dsa_loan customer security questions API')
  const cErr = new BackendNotAvailableError('Customer registration CAPTCHA', 'dsa_loan guest CAPTCHA endpoint')
  const unavailableHtml = await renderRegister({
    ...baseData,
    questionsError: qErr.message,
    questionsBackendUnavailable: true,
    captchaError: cErr.message,
    captchaBackendUnavailable: true,
  })
  assert.ok(unavailableHtml.includes(qErr.message))
  assert.ok(unavailableHtml.includes(cErr.message))
  assert.doesNotMatch(unavailableHtml, />Try again</)
  assert.doesNotMatch(unavailableHtml, /Get a new picture/)
})
