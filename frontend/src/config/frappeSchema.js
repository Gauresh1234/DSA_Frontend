/**
 * Central Frappe schema configuration for /dashboards (DSA Analytics).
 * Preserves the current frontend role, DocType, field, and persona names
 * until the backend mapping is finalized (see docs/backend-integration-map.md).
 */

export const FRAPPE_ROLES = {
  systemManager: 'System Manager',
  businessHead: 'DSA Business Head',
  finance: 'DSA Finance',
  salesManager: 'DSA Sales Manager',
  lenderRelations: 'DSA Lender Relations',
  operations: 'DSA Operations',
  partnerManager: 'DSA Partner Manager',
  advisor: 'DSA Advisor',
  partner: 'DSA Partner',
}

export const FRAPPE_DOCTYPES = {
  // Standard Frappe dashboard framework DocTypes
  dashboard: 'Dashboard',
  numberCard: 'Number Card',
  dashboardChart: 'Dashboard Chart',

  // DSA domain DocTypes (current frontend placeholders; unmapped in Frappe)
  loanEnquiry: 'Loan Enquiry',
  disbursal: 'Disbursal',
  commissionInvoice: 'Commission Invoice',
  lenderLogin: 'Lender Login',
  enquiryDocument: 'Enquiry Document',
  lenderQuery: 'Lender Query',
  dsaPartner: 'DSA Partner',
  partnerPayout: 'Partner Payout',
}

export const FRAPPE_FIELDS = {
  // Dashboard & widget metadata fields
  name: 'name',
  label: 'label',
  module: 'module',
  description: 'description',
  isDefault: 'is_default',
  documentType: 'document_type',
  currency: 'currency',
  fieldtype: 'fieldtype',
  numberCardType: 'number_card_type',
  chartName: 'chart_name',
  chartType: 'chart_type',
  type: 'type',
  lowerIsBetterFlag: 'lower_is_better',

  // User default & persona context keys
  activePersonaDefaultKey: 'dsa_active_persona',

  // Query & filter keys
  timespan: 'timespan',
  interval: 'interval',
  timeInterval: 'time_interval',
  fromDate: 'fromDate',
  toDate: 'toDate',
  fromDateSnake: 'from_date',
  toDateSnake: 'to_date',
  company: 'company',
  companyFilter: 'Company',
  product: 'Product',
  branch: 'Branch',
  lender: 'Lender',
  team: 'Team',
  advisor: 'Advisor',
  documentTypeFilter: 'Document type',
  partner: 'Partner',
  partnerType: 'Partner type',
  city: 'City',
  invoiceStatus: 'Invoice status',

  // Drilldown filter keys
  owner: 'owner',
  partnerKey: 'partner',
  status: 'status',
}

export const ALL_DASHBOARD_NAMES = [
  'Business Overview',
  'Team Pipeline',
  'My Pipeline',
  'Documents and KYC',
  'Lender Performance',
  'Partners and Referrals',
  'Payouts and Revenue',
  'My Referrals',
]

export const FRAPPE_PERSONAS = [
  {
    name: 'System admin',
    role: FRAPPE_ROLES.systemManager,
    priority: 1,
    home: 'Business Overview',
    allowed: [...ALL_DASHBOARD_NAMES],
  },
  {
    name: 'Business head',
    role: FRAPPE_ROLES.businessHead,
    priority: 2,
    home: 'Business Overview',
    allowed: [...ALL_DASHBOARD_NAMES],
  },
  {
    name: 'Finance',
    role: FRAPPE_ROLES.finance,
    priority: 3,
    home: 'Payouts and Revenue',
    allowed: ['Payouts and Revenue', 'Business Overview', 'Lender Performance'],
  },
  {
    name: 'Sales manager',
    role: FRAPPE_ROLES.salesManager,
    priority: 4,
    home: 'Team Pipeline',
    allowed: ['Team Pipeline', 'Business Overview', 'Lender Performance', 'Documents and KYC'],
    default_filters: { [FRAPPE_FIELDS.team]: '{{team}}' },
  },
  {
    name: 'Lender relations',
    role: FRAPPE_ROLES.lenderRelations,
    priority: 5,
    home: 'Lender Performance',
    allowed: ['Lender Performance', 'Documents and KYC', 'Team Pipeline'],
  },
  {
    name: 'Credit and operations',
    role: FRAPPE_ROLES.operations,
    priority: 6,
    home: 'Documents and KYC',
    allowed: ['Documents and KYC', 'Lender Performance'],
  },
  {
    name: 'Channel partner manager',
    role: FRAPPE_ROLES.partnerManager,
    priority: 7,
    home: 'Partners and Referrals',
    allowed: ['Partners and Referrals', 'Payouts and Revenue'],
  },
  {
    name: 'Advisor / RM',
    role: FRAPPE_ROLES.advisor,
    priority: 8,
    home: 'My Pipeline',
    allowed: ['My Pipeline', 'Documents and KYC'],
    default_filters: { [FRAPPE_FIELDS.owner]: '{{user}}' },
    locked_filters: [FRAPPE_FIELDS.advisor],
  },
  {
    name: 'Referral partner',
    role: FRAPPE_ROLES.partner,
    priority: 9,
    home: 'My Referrals',
    allowed: ['My Referrals'],
    default_filters: { [FRAPPE_FIELDS.partner]: '{{user}}' },
    locked_filters: [FRAPPE_FIELDS.partner],
  },
]

export function createInitialDashboardFilters() {
  return {
    [FRAPPE_FIELDS.timespan]: 'Last Quarter',
    [FRAPPE_FIELDS.interval]: 'Monthly',
    [FRAPPE_FIELDS.company]: '',
    [FRAPPE_FIELDS.product]: '',
    [FRAPPE_FIELDS.branch]: '',
    [FRAPPE_FIELDS.lender]: '',
    [FRAPPE_FIELDS.team]: '',
    [FRAPPE_FIELDS.advisor]: '',
    [FRAPPE_FIELDS.documentTypeFilter]: '',
    [FRAPPE_FIELDS.partner]: '',
    [FRAPPE_FIELDS.partnerType]: '',
    [FRAPPE_FIELDS.city]: '',
    [FRAPPE_FIELDS.invoiceStatus]: '',
  }
}

export function personaForRoles(roles = []) {
  const matched = FRAPPE_PERSONAS.filter(persona => roles.includes(persona.role))
  if (roles.includes(FRAPPE_ROLES.systemManager) && !matched.some(persona => persona.name === 'System admin')) {
    matched.unshift(FRAPPE_PERSONAS[0])
  }
  return matched.sort((a, b) => a.priority - b.priority)
}
