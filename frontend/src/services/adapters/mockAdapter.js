const DEMO_USER = {
  email: 'demo@example.com',
  password: 'Demo-Pass-2026',
  firstName: 'Asha',
  lastName: 'Demo',
  mobile: '9876543210',
}

const VALID_REFERRAL_CODE = 'AGT-0042'
const MAX_OPEN_ENQUIRIES = 5
const OPEN_STAGES = new Set(['received', 'in_review', 'documents', 'with_lender'])

// Home Loan purposes match docs/backend-integration-map.md; purposes for the other
// 4 types are frontend placeholders pending exact values from dsa_loan validate_enquiry.
const LOAN_PURPOSES_BY_TYPE = {
  'Home Loan': [
    'Purchase - Ready Property',
    'Purchase - Under Construction',
    'Self Construction',
    'Extension',
    'Renovation',
  ],
  'Loan Against Property': [
    'Business Expansion',
    'Personal Needs',
    'Debt Consolidation',
    'Medical / Education',
  ],
  'Balance Transfer': [
    'Lower Interest Rate',
    'Top-up with Balance Transfer',
    'Tenure Restructuring',
  ],
  Plot: [
    'Purchase of Residential Plot',
  ],
  'Plot + Construction': [
    'Purchase of Plot & Construction',
  ],
}

const VALID_INCOME_PROFILES = new Set([
  'Salaried',
  'Business Owner',
  'Self-employed Professional',
  'Freelancer / Gig Worker',
  'Agricultural Income',
  'Pension',
  'Rental Income',
  'NRI Income',
  'No Independent Income',
  'Other',
])

const VALID_STATES = new Set([
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
])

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
    loan_purpose: 'Lower Interest Rate',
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
    loan_purpose: 'Purchase of Residential Plot',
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
    loan_purpose: 'Purchase of Plot & Construction',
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
    loan_purpose: 'Renovation',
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
    loan_purpose: 'Extension',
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

  async function signUp({ first_name, last_name, email, mobile, consent } = {}) {
    const firstName = String(first_name || '').trim()
    const lastName = String(last_name || '').trim()
    const cleanEmail = String(email || '').trim().toLowerCase()
    const cleanedMobile = cleanMobile(mobile)

    if (!firstName || !lastName) {
      throw buildHttpError(417, 'Enter your first and last name.')
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw buildHttpError(417, 'Enter a valid email address.')
    }
    if (!cleanedMobile) {
      throw buildHttpError(417, 'Enter a valid 10-digit Indian mobile number.')
    }
    if (!consent?.accepted) {
      throw buildHttpError(417, 'Please accept the consent declaration to continue.')
    }

    if (!users.has(cleanEmail)) {
      users.set(cleanEmail, {
        email: cleanEmail,
        password: null,
        firstName,
        lastName,
        mobile: cleanedMobile,
      })
    }

    return { status: 'verification_sent' }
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
    const user = users.get(cleanId)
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
    return { success: true, message: 'Logged out.' }
  }

  async function requestPasswordReset({ email } = {}) {
    const cleanEmail = String(email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw buildHttpError(417, 'Enter a valid email address.')
    }
    return {
      success: true,
      message: 'If an account matches this email address, a password reset link has been sent.',
    }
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
    if (!VALID_STATES.has(state)) {
      throw buildHttpError(417, 'Select a valid Indian state or union territory.')
    }
    if (!VALID_INCOME_PROFILES.has(incomeProfile)) {
      throw buildHttpError(417, 'Select a valid income profile.')
    }

    if (!payload.consent?.accepted) {
      throw buildHttpError(417, 'Consent is required before submitting an enquiry.')
    }

    const referralCode = String(payload.referral_code || '').trim()
    if (referralCode && referralCode !== VALID_REFERRAL_CODE) {
      throw buildHttpError(417, `Unknown referral code "${referralCode}". Check the code or leave it blank.`)
    }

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
    signUp,
    getCurrentCustomer,
    loginCustomer,
    logoutCustomer,
    requestPasswordReset,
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
