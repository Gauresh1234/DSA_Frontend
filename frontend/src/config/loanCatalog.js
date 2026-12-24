export const LOAN_TYPES = [
  'Home Loan',
  'Loan Against Property',
  'Balance Transfer',
  'Plot',
  'Plot + Construction',
]

export const LOAN_PURPOSES_BY_TYPE = {
  'Home Loan': [
    'Purchase - Ready Property',
    'Purchase - Under Construction',
    'Self Construction',
    'Extension / Renovation',
  ],
  'Loan Against Property': [
    'Business Expansion',
    'Working Capital',
    'Education',
    'Medical',
    'Marriage',
    'Debt Consolidation',
    'Other Personal Need',
  ],
  'Balance Transfer': [
    'Balance Transfer',
    'Balance Transfer + Top-up',
  ],
  Plot: [
    'Plot Purchase',
  ],
  'Plot + Construction': [
    'Plot Purchase + Construction',
  ],
}

/*
 * The loan types customers pick from. The backend accepts only LOAN_TYPES, so
 * each option maps to one of those plus the purposes it covers. "Home Loan" is
 * split up here because it would overlap with the two purchase options.
 */
export const LOAN_OPTIONS = [
  {
    label: 'Purchase - Ready Property',
    loanType: 'Home Loan',
    purposes: ['Purchase - Ready Property'],
    summary: 'Buy a finished home, ready to move in.',
  },
  {
    label: 'Purchase - Under Construction',
    loanType: 'Home Loan',
    purposes: ['Purchase - Under Construction'],
    summary: 'Book a home in a project that is still being built.',
  },
  {
    label: 'Self Construction / Renovation',
    loanType: 'Home Loan',
    purposes: ['Self Construction', 'Extension / Renovation'],
    summary: 'Build on land you own, or extend and renovate your home.',
  },
  {
    label: 'Loan Against Property',
    loanType: 'Loan Against Property',
    purposes: LOAN_PURPOSES_BY_TYPE['Loan Against Property'],
    summary: 'Unlock equity in residential or commercial property.',
  },
  {
    label: 'Balance Transfer',
    loanType: 'Balance Transfer',
    purposes: LOAN_PURPOSES_BY_TYPE['Balance Transfer'],
    summary: 'Move an existing home loan for better terms or a top-up.',
  },
  {
    label: 'Plot',
    loanType: 'Plot',
    purposes: LOAN_PURPOSES_BY_TYPE.Plot,
    summary: 'Finance the purchase of a residential plot.',
  },
  {
    label: 'Plot + Construction',
    loanType: 'Plot + Construction',
    purposes: LOAN_PURPOSES_BY_TYPE['Plot + Construction'],
    summary: 'Combine plot acquisition and construction funding.',
  },
]

export const INCOME_PROFILES = [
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
]

export const CONTACT_METHODS = [
  'Phone',
  'Email',
  'WhatsApp',
  'Other',
]

export const CONTACT_TIMES = [
  'Morning (9 am - 12 pm)',
  'Afternoon (12 - 4 pm)',
  'Evening (4 - 8 pm)',
  'Any time',
]

export const INDIAN_STATES = [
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
]

/* Finds an option by its label. A backend type, as in an old "Home Loan" link, gives its first option. */
export function findLoanOption(name) {
  return LOAN_OPTIONS.find(option => option.label === name)
    ?? LOAN_OPTIONS.find(option => option.loanType === name)
}

export function getPurposesForLoanType(loanType) {
  return LOAN_PURPOSES_BY_TYPE[loanType] ? [...LOAN_PURPOSES_BY_TYPE[loanType]] : []
}

export function isValidLoanType(loanType) {
  return LOAN_TYPES.includes(loanType)
}

export function isValidLoanPurpose(loanType, loanPurpose) {
  const purposes = LOAN_PURPOSES_BY_TYPE[loanType]
  return Boolean(purposes && purposes.includes(loanPurpose))
}

export function isValidIncomeProfile(value) {
  return INCOME_PROFILES.includes(value)
}

export function isValidContactMethod(value) {
  return CONTACT_METHODS.includes(value)
}

export function isValidContactTime(value) {
  return CONTACT_TIMES.includes(value)
}

export function isValidIndianState(value) {
  return INDIAN_STATES.includes(value)
}
