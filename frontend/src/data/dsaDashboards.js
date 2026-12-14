const card = (title, value, format = 'number', change = 0, doctype = 'Loan Enquiry', options = {}) => ({
  // These local definitions describe the card; only the signed-in data
  // source may supply a metric value. Until then, show zero.
  title, value: 0, format, change: 0, doctype, lowerIsBetter: Boolean(options.lowerIsBetter),
  description: options.lowerIsBetter ? 'lower_is_better' : '',
})

const chart = (title, type, width = 'Half', labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']) => ({ title, type, width, labels })

export const dashboards = [
  {
    name: 'Business Overview', slug: 'business-overview', module: 'DSA', description: 'A live view of business performance across the loan journey.',
    filters: ['Product', 'Branch', 'Lender'],
    cards: [
      card('Enquiries this month', 1248, 'number', 12.4), card('Sanctioned value this month', 18_450_000, 'rupee', 8.2),
      card('Disbursed value this month', 12_840_000, 'rupee', 14.6, 'Disbursal'), card('Commission earned this month', 1_284_000, 'rupee', 9.8, 'Commission Invoice'),
      card('Enquiry to disbursal conversion', 18.6, 'percent', 2.3), card('Average turnaround', 6.8, 'days', -1.1, 'Loan Enquiry', { lowerIsBetter: true }),
    ],
    charts: [chart('Disbursed value by month', 'Line', 'Full'), chart('Enquiries started vs submitted', 'Bar', 'Half'), chart('Pipeline by stage', 'Percentage', 'Half'), chart('Product mix', 'Donut', 'Half'), chart('Disbursed by lender', 'Bar', 'Half'), chart('Disbursal by branch', 'Bar', 'Full')],
  },
  {
    name: 'Team Pipeline', slug: 'team-pipeline', module: 'Sales', description: 'Track activity, conversion and ageing across your team.',
    filters: ['Team', 'Advisor', 'Product'],
    cards: [card('Open enquiries in team', 386), card('Stuck over 7 days', 42, 'number', -8, 'Loan Enquiry', { lowerIsBetter: true }), card('Lender logins this week', 94, 'number', 12, 'Lender Login'), card('Sanctions this month', 68, 'number', 6), card('Team achievement', 84, 'percent', 4.2)],
    charts: [chart('Logins by advisor', 'Bar', 'Half', ['Neha', 'Aarav', 'Riya', 'Kabir', 'Isha']), chart('Team pipeline by stage', 'Percentage', 'Half'), chart('Login to sanction trend', 'Line', 'Half'), chart('Enquiries by source', 'Donut', 'Half', ['Walk-in', 'Website', 'Partner', 'Referral', 'Campaign']), chart('Ageing of open enquiries', 'Bar', 'Full', ['0–3 days', '4–7 days', '8–15 days', 'Over 15 days'])],
  },
  {
    name: 'My Pipeline', slug: 'my-pipeline', module: 'Sales', description: 'Your enquiries, customer follow-ups and monthly progress.',
    filters: ['Product'], lockedFilters: ['Advisor'],
    cards: [card('My open enquiries', 42), card('Waiting on customer documents', 8, 'number', -2, 'Enquiry Document', { lowerIsBetter: true }), card('Open lender queries', 5, 'number', -1, 'Lender Query', { lowerIsBetter: true }), card('My disbursals this month', 2_450_000, 'rupee', 18, 'Disbursal'), card('My target achieved', 76, 'percent', 6)],
    charts: [chart('My enquiries by stage', 'Percentage', 'Full'), chart('My logins vs target', 'Bar', 'Half'), chart('My product mix', 'Donut', 'Half'), chart('Follow-ups due in 7 days', 'Bar', 'Full', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])],
  },
  {
    name: 'Documents and KYC', slug: 'documents-and-kyc', module: 'Operations', description: 'Keep identity verification and lender documentation moving.',
    filters: ['Lender', 'Product', 'Document type'],
    cards: [card('KYC completed through DigiLocker', 72, 'percent', 5), card('Documents pending upload', 64, 'number', -12, 'Enquiry Document', { lowerIsBetter: true }), card('Awaiting verification', 38, 'number', -6, 'Enquiry Document', { lowerIsBetter: true }), card('Average verification time', 14.2, 'days', -1.8, 'Enquiry Document', { lowerIsBetter: true }), card('Rejected this month', 12, 'number', -3, 'Enquiry Document', { lowerIsBetter: true })],
    charts: [chart('Document status', 'Percentage', 'Full'), chart('Verification queue by age', 'Bar', 'Half', ['Today', '1–2 days', '3–5 days', 'Over 5 days']), chart('Rejection reasons', 'Donut', 'Half', ['Blurry image', 'Mismatch', 'Expired', 'Other']), chart('Lender queries raised vs closed', 'Bar', 'Full'), chart('Bank statement fetch success', 'Line', 'Half')],
  },
  {
    name: 'Lender Performance', slug: 'lender-performance', module: 'Lender Relations', description: 'Compare lender turnaround, sanctions and query volumes.',
    filters: ['Lender', 'Product'],
    cards: [card('Files currently with lenders', 214), card('Average lender turnaround', 8.4, 'days', -1.2, 'Loan Enquiry', { lowerIsBetter: true }), card('Sanction rate', 64, 'percent', 3), card('Open lender queries', 31, 'number', -7, 'Lender Query', { lowerIsBetter: true }), card('Average sanctioned interest', 8.65, 'percent', -0.15)],
    charts: [chart('Disbursed by lender', 'Bar', 'Half', ['Lender A', 'Lender B', 'Lender C', 'Lender D']), chart('Turnaround by lender', 'Bar', 'Half', ['Lender A', 'Lender B', 'Lender C', 'Lender D']), chart('Sanction rate by lender', 'Line', 'Full'), chart('Rejection reasons by lender', 'Donut', 'Half', ['Eligibility', 'Credit score', 'Documents', 'Other']), chart('Logins by lender', 'Bar', 'Half', ['Lender A', 'Lender B', 'Lender C', 'Lender D'])],
  },
  {
    name: 'Partners and Referrals', slug: 'partners-and-referrals', module: 'Partnerships', description: 'Understand which partners are growing a healthy pipeline.',
    filters: ['Partner', 'Partner type', 'City'],
    cards: [card('Active partners this month', 86, 'number', 11, 'DSA Partner'), card('Referred enquiries this month', 328, 'number', 16, 'Loan Enquiry'), card('Partner referral conversion', 21, 'percent', 2.1), card('Partner payout due', 684_000, 'rupee', 8, 'Partner Payout')],
    charts: [chart('Enquiries by partner · top 10', 'Bar', 'Full', ['Sea View', 'Prime CA', 'Aarav Group', 'Homewise', 'Others']), chart('Referrals by month', 'Line', 'Half'), chart('Payout status', 'Percentage', 'Half', ['Paid', 'Approved', 'Pending', 'On hold']), chart('New partners onboarded', 'Bar', 'Full')],
  },
  {
    name: 'Payouts and Revenue', slug: 'payouts-and-revenue', module: 'Finance', description: 'Follow commission receivables, partner payouts and revenue.',
    filters: ['Lender', 'Invoice status'],
    cards: [card('Commission receivable', 4_680_000, 'rupee', 8, 'Commission Invoice'), card('Commission received this month', 1_840_000, 'rupee', 14, 'Commission Invoice'), card('Partner payouts due', 684_000, 'rupee', -5, 'Partner Payout', { lowerIsBetter: true }), card('Invoices overdue over 45 days', 18, 'number', -4, 'Commission Invoice', { lowerIsBetter: true }), card('Net revenue this month', 1_156_000, 'rupee', 12)],
    charts: [chart('Commission earned vs received', 'Line', 'Full'), chart('Receivable by lender', 'Bar', 'Half', ['Lender A', 'Lender B', 'Lender C', 'Lender D']), chart('Receivable ageing', 'Bar', 'Half', ['0–30 days', '31–45 days', '46–90 days', 'Over 90 days']), chart('Payout by product', 'Donut', 'Half', ['Home', 'Personal', 'Business', 'Other'])],
  },
  {
    name: 'My Referrals', slug: 'my-referrals', module: 'Partner Portal', description: 'A clear view of the customers you referred and partner earnings.',
    filters: [], lockedFilters: ['Partner'],
    cards: [card('Enquiries referred this month', 18), card('Under process', 12), card('Disbursed this month', 1_280_000, 'rupee', 20, 'Disbursal'), card('Payout earned', 96_000, 'rupee', 14, 'Partner Payout'), card('Payout paid', 74_000, 'rupee', 8, 'Partner Payout')],
    charts: [chart('My referrals by stage', 'Percentage', 'Full'), chart('Referrals by month', 'Bar', 'Half'), chart('Payout status', 'Percentage', 'Half', ['Paid', 'Approved', 'Pending', 'On hold'])],
  },
]

export const personas = [
  { name: 'System admin', role: 'System Manager', priority: 1, home: 'Business Overview', allowed: dashboards.map(item => item.name) },
  { name: 'Business head', role: 'DSA Business Head', priority: 2, home: 'Business Overview', allowed: dashboards.map(item => item.name) },
  { name: 'Finance', role: 'DSA Finance', priority: 3, home: 'Payouts and Revenue', allowed: ['Payouts and Revenue', 'Business Overview', 'Lender Performance'] },
  { name: 'Sales manager', role: 'DSA Sales Manager', priority: 4, home: 'Team Pipeline', allowed: ['Team Pipeline', 'Business Overview', 'Lender Performance', 'Documents and KYC'], default_filters: { Team: '{{team}}' } },
  { name: 'Lender relations', role: 'DSA Lender Relations', priority: 5, home: 'Lender Performance', allowed: ['Lender Performance', 'Documents and KYC', 'Team Pipeline'] },
  { name: 'Credit and operations', role: 'DSA Operations', priority: 6, home: 'Documents and KYC', allowed: ['Documents and KYC', 'Lender Performance'] },
  { name: 'Channel partner manager', role: 'DSA Partner Manager', priority: 7, home: 'Partners and Referrals', allowed: ['Partners and Referrals', 'Payouts and Revenue'] },
  { name: 'Advisor / RM', role: 'DSA Advisor', priority: 8, home: 'My Pipeline', allowed: ['My Pipeline', 'Documents and KYC'], default_filters: { owner: '{{user}}' }, locked_filters: ['Advisor'] },
  { name: 'Referral partner', role: 'DSA Partner', priority: 9, home: 'My Referrals', allowed: ['My Referrals'], default_filters: { Partner: '{{user}}' }, locked_filters: ['Partner'] },
]

export const buildDemoDashboard = dashboard => ({
  ...dashboard,
  charts: dashboard.charts.map(item => ({ ...item, labels: [], datasets: [] })),
})

export function dashboardByName(name) {
  return dashboards.find(item => item.name === name || item.slug === name)
}

export function personaForRoles(roles = []) {
  const matched = personas.filter(persona => roles.includes(persona.role))
  if (roles.includes('System Manager') && !matched.some(persona => persona.name === 'System admin')) {
    matched.unshift(personas[0])
  }
  return matched.sort((a, b) => a.priority - b.priority)
}
