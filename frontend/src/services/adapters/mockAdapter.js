import {
  LOAN_PURPOSES_BY_TYPE,
  isValidContactMethod,
  isValidContactTime,
  isValidIncomeProfile,
  isValidIndianState,
} from '../../config/loanCatalog.js'
import { normaliseMobile } from '../profileDetails.js'

const DEMO_USER = {
  email: 'demo@example.com',
  password: 'Demo-Pass-2026',
  firstName: 'Asha',
  lastName: 'Demo',
  mobile: '9876543210',
}

const VALID_REFERRAL_CODE = 'AGT-0042'

// No email is sent in mock mode: every emailed code is this one.
export const MOCK_EMAIL_CODE = '123456'
export const MOCK_CAPTCHA_ANSWER = 'FIN42'
const CAPTCHA_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="56"><rect width="180" height="56" fill="#eef2f7"/><text x="90" y="37" font-family="monospace" font-size="28" letter-spacing="6" text-anchor="middle" fill="#0b1f4d">${MOCK_CAPTCHA_ANSWER}</text></svg>`
const SECURITY_QUESTIONS = [
  { id: 1, question: 'What was the name of your first school?' },
  { id: 2, question: 'In which city were you born?' },
  { id: 3, question: 'What was your childhood nickname?' },
  { id: 4, question: 'What was the name of your first pet?' },
]
// Mock-only approximation: in production the Frappe server decides which stages
// count as open and returns an error if the limit is reached. The UI never counts.
const MAX_OPEN_ENQUIRIES = 5
const OPEN_STAGES = new Set(['received', 'in_review', 'documents', 'with_lender'])

const SEEDED_ENQUIRIES = [
  {
    id: 'CRM-LEAD-2026-00011',
    reference: 'CRM-LEAD-2026-00011',
    portal_user: DEMO_USER.email,
    loan_type: 'Home Loan',
    loan_purpose: 'Purchase - Ready Property',
    amount: 5000000,
    tenure_months: 240,
    city: 'Pune',
    state: 'Maharashtra',
    income_profile: 'Salaried',
    stage: 'received',
    stage_label: 'Enquiry received',
    action_needed: false,
    application_id: null,
    created: '2026-12-10 09:30:00',
    updated: '2026-12-10 09:30:00',
  },
  {
    id: 'CRM-LEAD-2026-00012',
    reference: 'CRM-LEAD-2026-00012',
    portal_user: DEMO_USER.email,
    loan_type: 'Loan Against Property',
    loan_purpose: 'Business Expansion',
    amount: 3500000,
    tenure_months: 120,
    city: 'Mumbai',
    state: 'Maharashtra',
    income_profile: 'Business Owner',
    stage: 'in_review',
    stage_label: 'We need more information from you',
    action_needed: true,
    application_id: null,
    created: '2026-12-08 14:15:00',
    updated: '2026-12-12 11:00:00',
  },
  {
    id: 'CRM-LEAD-2026-00013',
    reference: 'CRM-LEAD-2026-00013',
    portal_user: DEMO_USER.email,
    loan_type: 'Home Loan',
    loan_purpose: 'Purchase - Under Construction',
    amount: 6500000,
    tenure_months: 240,
    city: 'Bengaluru',
    state: 'Karnataka',
    income_profile: 'Salaried',
    stage: 'documents',
    stage_label: 'Documents needed',
    action_needed: true,
    application_id: 'APP-2026-00021',
    created: '2026-12-04 10:20:00',
    updated: '2026-12-13 16:45:00',
  },
  {
    id: 'CRM-LEAD-2026-00014',
    reference: 'CRM-LEAD-2026-00014',
    portal_user: DEMO_USER.email,
    loan_type: 'Balance Transfer',
    loan_purpose: 'Balance Transfer',
    amount: 4200000,
    tenure_months: 180,
    city: 'Hyderabad',
    state: 'Telangana',
    income_profile: 'Self-employed Professional',
    stage: 'with_lender',
    stage_label: 'With the lender',
    action_needed: false,
    application_id: 'APP-2026-00019',
    created: '2026-11-28 12:00:00',
    updated: '2026-12-11 10:15:00',
  },
  {
    id: 'CRM-LEAD-2026-00015',
    reference: 'CRM-LEAD-2026-00015',
    portal_user: DEMO_USER.email,
    loan_type: 'Plot',
    loan_purpose: 'Plot Purchase',
    amount: 2800000,
    tenure_months: 120,
    city: 'Jaipur',
    state: 'Rajasthan',
    income_profile: 'Salaried',
    stage: 'sanctioned',
    stage_label: 'Sanctioned',
    action_needed: false,
    application_id: 'APP-2026-00015',
    created: '2026-11-18 15:10:00',
    updated: '2026-12-09 17:30:00',
  },
  {
    id: 'CRM-LEAD-2026-00016',
    reference: 'CRM-LEAD-2026-00016',
    portal_user: DEMO_USER.email,
    loan_type: 'Plot + Construction',
    loan_purpose: 'Plot Purchase + Construction',
    amount: 7200000,
    tenure_months: 240,
    city: 'Ahmedabad',
    state: 'Gujarat',
    income_profile: 'Business Owner',
    stage: 'disbursed',
    stage_label: 'Disbursed',
    action_needed: false,
    application_id: 'APP-2026-00009',
    created: '2026-10-20 11:05:00',
    updated: '2026-12-01 18:20:00',
  },
  {
    id: 'CRM-LEAD-2026-00017',
    reference: 'CRM-LEAD-2026-00017',
    portal_user: DEMO_USER.email,
    loan_type: 'Home Loan',
    loan_purpose: 'Extension / Renovation',
    amount: 1200000,
    tenure_months: 84,
    city: 'Kochi',
    state: 'Kerala',
    income_profile: 'Pension',
    stage: 'closed',
    stage_label: 'Closed',
    action_needed: false,
    application_id: 'APP-2026-00005',
    created: '2026-09-12 09:45:00',
    updated: '2026-11-05 14:10:00',
  },
  {
    id: 'CRM-LEAD-2026-00018',
    reference: 'CRM-LEAD-2026-00018',
    portal_user: DEMO_USER.email,
    loan_type: 'Home Loan',
    loan_purpose: 'Extension / Renovation',
    amount: 1800000,
    tenure_months: 120,
    city: 'Nagpur',
    state: 'Maharashtra',
    income_profile: 'Salaried',
    stage: 'not_proceeding',
    stage_label: 'Not going ahead',
    action_needed: false,
    application_id: null,
    created: '2026-10-03 16:00:00',
    updated: '2026-10-22 12:30:00',
  },
]

function buildHttpError(status, message) {
  const err = new Error(message)
  err.response = {
    status,
    data: {
      success: false,
      message,
    },
  }
  return err
}

function cleanMobile(value) {
  const digits = String(value ?? '').replace(/[^\d]/g, '')
  if (/^\d{10}$/.test(digits)) return digits
  if (/^91\d{10}$/.test(digits)) return digits.slice(2)
  return ''
}

function formatTimestamp(date = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function toCustomerSafeItem(item) {
  return {
    id: item.id,
    reference: item.reference,
    loan_type: item.loan_type,
    loan_purpose: item.loan_purpose,
    amount: item.amount,
    tenure_months: item.tenure_months,
    city: item.city,
    ...(item.state && { state: item.state }),
    ...(item.income_profile && { income_profile: item.income_profile }),
    stage: item.stage,
    stage_label: item.stage_label,
    action_needed: Boolean(item.action_needed),
    application_id: item.application_id ?? null,
    created: item.created,
    updated: item.updated,
  }
}

export function createMockAdapter({ initialSignedInEmail = null } = {}) {
  const users = new Map([[DEMO_USER.email, { ...DEMO_USER }]])
  let currentUserEmail = initialSignedInEmail && users.has(initialSignedInEmail) ? initialSignedInEmail : null
  const enquiries = SEEDED_ENQUIRIES.map(item => ({ ...item }))
  let sequence = 19

  function requireCustomer() {
    if (!currentUserEmail || !users.has(currentUserEmail)) {
      throw buildHttpError(401, 'Authentication required.')
    }
    return users.get(currentUserEmail)
  }

  function mapCustomer(user) {
    return {
      id: user.email,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      mobile: user.mobile,
    }
  }

  const pending = new Map()
  let nextCustomerId = 1
  let resetEmail = null
  let resetGranted = false
  let newEmail = null

  const normalise = value => String(value || '').trim().toLowerCase()
  const findUser = identifier => users.get(identifier)
    || [...users.values()].find(user => user.username === identifier)

  async function getSecurityQuestions() {
    return { success: true, questions: SECURITY_QUESTIONS.map(item => ({ ...item })) }
  }

  async function getCaptcha() {
    return { success: true, captchaId: 'mock-captcha', image: CAPTCHA_SVG }
  }

  async function registerCustomer(data = {}) {
    if (String(data.captchaAnswer || '').trim().toUpperCase() !== MOCK_CAPTCHA_ANSWER) {
      throw buildHttpError(400, 'The CAPTCHA characters do not match.')
    }

    const email = normalise(data.email)
    const username = normalise(data.username)
    const taken = [...users.values()].some(
      user => user.email === email || user.username === username || user.mobile === data.phoneNumber
    )
    if (taken) {
      throw buildHttpError(409, 'Email, username or phone number already registered.')
    }

    const customerId = nextCustomerId
    nextCustomerId += 1
    pending.set(customerId, {
      email,
      username,
      password: data.password,
      firstName: String(data.firstName || '').trim(),
      lastName: String(data.lastName || '').trim(),
      mobile: data.phoneNumber,
    })

    return { success: true, customerId, message: 'Registration received. Enter the code sent to your email.' }
  }

  async function verifyRegistrationOtp({ customerId, otp } = {}) {
    const user = pending.get(Number(customerId))
    if (!user || otp !== MOCK_EMAIL_CODE) {
      throw buildHttpError(400, 'Invalid or expired verification code.')
    }
    pending.delete(Number(customerId))
    users.set(user.email, user)
    return { success: true, message: 'Your email has been verified.' }
  }

  async function resendRegistrationOtp({ customerId } = {}) {
    if (!pending.has(Number(customerId))) {
      throw buildHttpError(400, 'We could not find that registration. Please register again.')
    }
    return { success: true, message: 'A new code was sent to your email.' }
  }

  async function getCurrentCustomer() {
    if (!currentUserEmail || !users.has(currentUserEmail)) {
      return { success: false, customer: null }
    }
    return {
      success: true,
      customer: mapCustomer(users.get(currentUserEmail)),
    }
  }

  async function loginCustomer({ identifier, password } = {}) {
    const cleanId = String(identifier || '').trim().toLowerCase()
    const user = findUser(cleanId)
    if (!user || !user.password || password !== user.password) {
      throw buildHttpError(401, 'Invalid login credentials')
    }
    currentUserEmail = user.email
    return {
      success: true,
      message: 'Logged In',
      customer: mapCustomer(user),
    }
  }

  async function logoutCustomer() {
    currentUserEmail = null
    newEmail = null
    return { success: true, message: 'Logged out.' }
  }

  async function requestPasswordReset({ email } = {}) {
    const cleanEmail = normalise(email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw buildHttpError(417, 'Enter a valid email address.')
    }
    resetEmail = cleanEmail
    resetGranted = false
    return {
      success: true,
      message: 'If an account matches this email address, a verification code has been sent.',
    }
  }

  async function verifyPasswordResetOtp({ email, otp } = {}) {
    if (normalise(email) !== resetEmail || !users.has(resetEmail) || otp !== MOCK_EMAIL_CODE) {
      throw buildHttpError(400, 'Invalid or expired verification code.')
    }
    resetGranted = true
    return { success: true, message: 'Code verified. Choose a new password.' }
  }

  async function resetPassword({ newPassword } = {}) {
    if (!resetGranted) {
      throw buildHttpError(401, 'Your verification has expired.')
    }
    users.get(resetEmail).password = newPassword
    resetGranted = false
    resetEmail = null
    return { success: true, message: 'Password changed successfully. Please log in using your new password.' }
  }

  async function updateProfile({ firstName, lastName, mobile } = {}) {
    const user = requireCustomer()
    const first = String(firstName || '').trim()
    const last = String(lastName || '').trim()
    if (first.length < 2 || last.length < 2) {
      throw buildHttpError(417, 'First and last name must contain at least 2 characters.')
    }
    const number = normaliseMobile(mobile)
    if (!number) {
      throw buildHttpError(417, 'Enter a valid mobile number.')
    }
    if ([...users.values()].some(other => other !== user && normaliseMobile(other.mobile) === number)) {
      throw buildHttpError(409, 'This mobile number is already used by another account.')
    }

    Object.assign(user, { firstName: first, lastName: last, mobile: number })
    return { success: true, customer: mapCustomer(user) }
  }

  async function requestEmailChange({ email } = {}) {
    requireCustomer()
    const cleanEmail = normalise(email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw buildHttpError(417, 'Enter a valid email address.')
    }
    if (users.has(cleanEmail)) {
      throw buildHttpError(409, 'This email address is already used by an account.')
    }
    newEmail = cleanEmail
    return { success: true, message: `We sent a 6-digit code to ${cleanEmail}.` }
  }

  async function verifyEmailChange({ email, otp } = {}) {
    const user = requireCustomer()
    if (!newEmail || normalise(email) !== newEmail || otp !== MOCK_EMAIL_CODE) {
      throw buildHttpError(400, 'Invalid or expired verification code.')
    }

    // The email is the account id here, so the account and its enquiries move with it.
    const oldEmail = user.email
    users.delete(oldEmail)
    user.email = newEmail
    users.set(newEmail, user)
    for (const item of enquiries) {
      if (item.portal_user === oldEmail) item.portal_user = newEmail
    }
    currentUserEmail = newEmail
    newEmail = null
    return { success: true, customer: mapCustomer(user) }
  }

  async function createEnquiry(payload = {}) {
    const user = requireCustomer()

    const loanType = String(payload.loan_type || '').trim()
    const loanPurpose = String(payload.loan_purpose || '').trim()
    const allowedPurposes = LOAN_PURPOSES_BY_TYPE[loanType]
    if (!allowedPurposes) {
      throw buildHttpError(417, `Unsupported loan type "${loanType}".`)
    }
    if (!allowedPurposes.includes(loanPurpose)) {
      throw buildHttpError(417, `Select a valid loan purpose for ${loanType}.`)
    }

    const amount = Number(payload.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      throw buildHttpError(417, 'Loan amount must be greater than zero.')
    }

    const tenureMonths = Number(payload.tenure_months)
    if (!Number.isInteger(tenureMonths) || tenureMonths < 12 || tenureMonths > 360) {
      throw buildHttpError(417, 'Loan tenure must be between 12 and 360 months.')
    }

    const city = String(payload.city || '').trim()
    const state = String(payload.state || '').trim()
    const incomeProfile = String(payload.income_profile || '').trim()
    if (!city) {
      throw buildHttpError(417, 'Enter your city.')
    }
    if (!isValidIndianState(state)) {
      throw buildHttpError(417, 'Select a valid Indian state or union territory.')
    }
    if (!isValidIncomeProfile(incomeProfile)) {
      throw buildHttpError(417, 'Select a valid income profile.')
    }

    const contactMethod = String(payload.preferred_contact_method || '').trim()
    if (contactMethod && !isValidContactMethod(contactMethod)) {
      throw buildHttpError(417, 'Select a valid preferred contact method.')
    }

    const contactTime = String(payload.preferred_contact_time || '').trim()
    if (contactTime && !isValidContactTime(contactTime)) {
      throw buildHttpError(417, 'Select a valid preferred contact time.')
    }

    if (!payload.consent?.accepted) {
      throw buildHttpError(417, 'Consent is required before submitting an enquiry.')
    }

    const referralCode = String(payload.referral_code || '').trim()
    if (referralCode && referralCode !== VALID_REFERRAL_CODE) {
      throw buildHttpError(417, `Unknown referral code "${referralCode}". Check the code or leave it blank.`)
    }

    // Mock-only check; production relies on the Frappe backend to define open stages.
    const openCount = enquiries.filter(
      item => item.portal_user === user.email && OPEN_STAGES.has(item.stage)
    ).length
    if (openCount >= MAX_OPEN_ENQUIRIES) {
      throw buildHttpError(417, 'You can have at most 5 open enquiries at a time.')
    }

    const id = `CRM-LEAD-2026-${String(sequence).padStart(5, '0')}`
    sequence += 1
    const created = formatTimestamp()

    enquiries.unshift({
      id,
      reference: id,
      portal_user: user.email,
      loan_type: loanType,
      loan_purpose: loanPurpose,
      amount,
      tenure_months: tenureMonths,
      city,
      state,
      income_profile: incomeProfile,
      stage: 'received',
      stage_label: 'Enquiry received',
      action_needed: false,
      application_id: null,
      created,
      updated: created,
    })

    return {
      id,
      reference: id,
      stage: 'received',
      created,
    }
  }

  async function getEnquiries() {
    const user = requireCustomer()
    return {
      items: enquiries
        .filter(item => item.portal_user === user.email)
        .map(toCustomerSafeItem),
    }
  }

  async function getEnquiry(id) {
    const user = requireCustomer()
    const found = enquiries.find(
      item => item.portal_user === user.email && (item.id === id || item.reference === id)
    )
    if (!found) {
      throw buildHttpError(404, 'Enquiry not found.')
    }
    return toCustomerSafeItem(found)
  }

  return {
    getSecurityQuestions,
    getCaptcha,
    registerCustomer,
    verifyRegistrationOtp,
    resendRegistrationOtp,
    verifyPasswordResetOtp,
    resetPassword,
    getCurrentCustomer,
    loginCustomer,
    logoutCustomer,
    requestPasswordReset,
    updateProfile,
    requestEmailChange,
    verifyEmailChange,
    createEnquiry,
    getEnquiries,
    getEnquiry,
    clearCsrfToken: () => {},
    clearCustomerSessionCache: () => {},
    setCachedCustomerSession: () => {},
  }
}

export const mockAdapter = createMockAdapter()

export default mockAdapter
