export const LOAN_TYPES = ['Home Loan']

export const LOAN_PURPOSES_BY_TYPE = {
  'Home Loan': [
    'Purchase – New Property',
    'Purchase – Resale Property',
    'Self Construction',
    'Plot Purchase',
    'Home Extension',
    'Balance Transfer',
    'Balance Transfer + Top-up',
    'Home Loan Top-up',
  ],
}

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

export const LOAN_TYPE_SUMMARIES = {
  'Home Loan': 'Finance your home purchase, construction, extension or existing home loan.',
}

export function getPurposesForLoanType(loanType) {
  return LOAN_PURPOSES_BY_TYPE[loanType]
    ? [...LOAN_PURPOSES_BY_TYPE[loanType]]
    : []
}

export function isValidLoanType(loanType) {
  return LOAN_TYPES.includes(loanType)
}

export function isValidLoanPurpose(loanType, loanPurpose) {
  return Boolean(
    LOAN_PURPOSES_BY_TYPE[loanType]?.includes(loanPurpose)
  )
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
