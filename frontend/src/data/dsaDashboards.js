const cardSampleMetrics = new WeakMap()

const card = (title, value, format = 'number', change = 0, doctype = 'Loan Enquiry', options = {}) => {
  // Keep zeroed defaults on card metadata so live mode never displays
  // illustrative numbers if remote values are unavailable.
  const entry = {
    title,
    value: 0,
    format,
    change: 0,
    doctype,
    lowerIsBetter: Boolean(options.lowerIsBetter),
    description: options.lowerIsBetter ? 'lower_is_better' : '',
  }
  cardSampleMetrics.set(entry, {
    value: Number(value) || 0,
    change: Number(change) || 0,
  })
  return entry
}

const sampleChartsByTitle = {
  'Disbursed value by month': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [{ name: 'Disbursed (₹ L)', values: [148, 172, 165, 198, 224, 256] }],
  },
  'Enquiries started vs submitted': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      { name: 'Started', values: [210, 235, 220, 260, 285, 310] },
      { name: 'Submitted', values: [142, 164, 158, 188, 206, 228] },
    ],
  },
  'Pipeline by stage': {
    labels: ['Submitted', 'With lender', 'Sanctioned', 'Disbursed'],
    datasets: [{ name: 'Enquiries', values: [320, 214, 148, 96] }],
  },
  'Product mix': {
    labels: ['Home loan', 'LAP', 'Personal loan', 'Business loan', 'Vehicle loan'],
    datasets: [{ name: 'Share', values: [440, 230, 265, 190, 123] }],
  },
  'Disbursed by lender': {
    labels: ['Lender A', 'Lender B', 'Lender C', 'Lender D'],
    datasets: [{ name: 'Disbursed (₹ L)', values: [340, 285, 210, 165] }],
  },
  'Disbursal by branch': {
    labels: ['Mumbai', 'Pune', 'Bengaluru', 'Delhi'],
    datasets: [{ name: 'Disbursed (₹ L)', values: [410, 275, 320, 245] }],
  },
  'Logins by advisor': {
    datasets: [{ name: 'Logins', values: [24, 19, 22, 16, 13] }],
  },
  'Team pipeline by stage': {
    labels: ['Submitted', 'With lender', 'Sanctioned', 'Disbursed'],
    datasets: [{ name: 'Open files', values: [142, 118, 76, 50] }],
  },
  'Login to sanction trend': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [{ name: 'Sanctions', values: [42, 48, 45, 54, 61, 68] }],
  },
  'Enquiries by source': {
    datasets: [{ name: 'Enquiries', values: [84, 112, 96, 58, 36] }],
  },
  'Ageing of open enquiries': {
    datasets: [{ name: 'Files', values: [184, 118, 56, 28] }],
  },
  'My enquiries by stage': {
    labels: ['Draft', 'Submitted', 'With lender', 'Sanctioned'],
    datasets: [{ name: 'Files', values: [9, 14, 12, 7] }],
  },
  'My logins vs target': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      { name: 'Logins', values: [14, 16, 15, 19, 21, 24] },
      { name: 'Target', values: [18, 18, 20, 20, 22, 22] },
    ],
  },
  'My product mix': {
    labels: ['Home loan', 'LAP', 'Personal loan', 'Business loan'],
    datasets: [{ name: 'Files', values: [18, 9, 10, 5] }],
  },
  'Follow-ups due in 7 days': {
    datasets: [{ name: 'Tasks', values: [6, 8, 5, 7, 4, 2, 1] }],
  },
  'Document status': {
    labels: ['Verified', 'Awaiting review', 'Pending upload', 'Rejected'],
    datasets: [{ name: 'Documents', values: [192, 38, 64, 12] }],
  },
  'Verification queue by age': {
    datasets: [{ name: 'Files', values: [18, 11, 6, 3] }],
  },
  'Rejection reasons': {
    datasets: [{ name: 'Rejected', values: [5, 4, 2, 1] }],
  },
  'Lender queries raised vs closed': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      { name: 'Raised', values: [28, 32, 25, 34, 29, 26] },
      { name: 'Closed', values: [24, 30, 23, 31, 27, 25] },
    ],
  },
  'Bank statement fetch success': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [{ name: 'Success (%)', values: [81, 83, 84, 86, 88, 91] }],
  },
  'Turnaround by lender': {
    datasets: [{ name: 'Avg days', values: [7, 9, 8, 11] }],
  },
  'Sanction rate by lender': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [{ name: 'Sanction rate (%)', values: [58, 60, 61, 63, 62, 64] }],
  },
  'Rejection reasons by lender': {
    datasets: [{ name: 'Cases', values: [24, 19, 15, 8] }],
  },
  'Logins by lender': {
    datasets: [{ name: 'Logins', values: [72, 58, 49, 35] }],
  },
  'Enquiries by partner · top 10': {
    datasets: [{ name: 'Enquiries', values: [74, 62, 54, 48, 90] }],
  },
  'Referrals by month': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [{ name: 'Referrals', values: [38, 44, 49, 53, 61, 68] }],
  },
  'Payout status': {
    datasets: [{ name: 'Count', values: [42, 18, 12, 4] }],
  },
  'New partners onboarded': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [{ name: 'Partners', values: [9, 12, 11, 15, 14, 18] }],
  },
  'Commission earned vs received': {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      { name: 'Earned (₹ L)', values: [14, 16, 15, 18, 20, 22] },
      { name: 'Received (₹ L)', values: [11, 13, 14, 15, 17, 19] },
    ],
  },
  'Receivable by lender': {
    datasets: [{ name: 'Receivable (₹ L)', values: [16, 13, 10, 8] }],
  },
  'Receivable ageing': {
    datasets: [{ name: 'Invoices', values: [34, 19, 12, 6] }],
  },
  'Payout by product': {
    datasets: [{ name: 'Share', values: [48, 22, 19, 11] }],
  },
  'My referrals by stage': {
    labels: ['Submitted', 'With lender', 'Sanctioned', 'Disbursed'],
    datasets: [{ name: 'Referrals', values: [6, 5, 4, 3] }],
  },
}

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
  cards: (dashboard.cards || []).map((item) => {
    const sample = cardSampleMetrics.get(item) || { value: 0, change: 0 }
    return {
      ...item,
      value: sample.value,
      change: sample.change,
    }
  }),
  charts: (dashboard.charts || []).map((item) => {
    const sample = sampleChartsByTitle[item.title]
    const labels = sample?.labels || item.labels || ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
    const datasets = (sample?.datasets || [{ name: item.title, values: labels.map((_, idx) => 20 + idx * 5) }]).map(series => ({
      name: series.name,
      values: series.values.slice(0, labels.length),
    }))
    return {
      ...item,
      labels,
      datasets,
    }
  }),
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
