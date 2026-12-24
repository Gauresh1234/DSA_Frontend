/*
 * Presentation logic for the customer dashboard. Uses only the fields in
 * docs/backend-contract.md.
 */
import { ENQUIRY_TRACKER_STAGES, getStageTrackerIndex, isOutcomeStage } from './enquiryStages.js'

export const ENQUIRY_GROUPS = [
  { key: 'in_progress', label: 'In progress' },
  { key: 'disbursed', label: 'Disbursed' },
  { key: 'closed', label: 'Closed' },
]

export function groupEnquiries(items = []) {
  const groups = { in_progress: [], disbursed: [], closed: [] }

  for (const item of items) {
    if (item.stage === 'disbursed') groups.disbursed.push(item)
    else if (isOutcomeStage(item.stage)) groups.closed.push(item)
    else groups.in_progress.push(item)
  }

  return groups
}

export function getDefaultGroup(groups) {
  return ENQUIRY_GROUPS.find(group => groups[group.key].length)?.key ?? 'in_progress'
}

const rupee = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

/* Short form only when it is exact to two decimals, so nothing is rounded away. */
export function formatLoanAmount(value) {
  const amount = Math.round(Number(value) || 0)

  if (amount >= 10000000 && amount % 100000 === 0) return `₹${amount / 10000000} crore`
  if (amount >= 100000 && amount % 1000 === 0) return `₹${amount / 100000} lakh`
  return rupee.format(amount)
}

export function formatTenure(months) {
  const total = Number(months)
  if (!Number.isInteger(total) || total <= 0) return ''
  if (total % 12) return `${total} months`
  return total === 12 ? '1 year' : `${total / 12} years`
}

/* State of tracker step `index` for an enquiry at `stage`. */
export function getStepState(stage, index) {
  const current = getStageTrackerIndex(stage)
  if (current < 0) return ''

  // The last stage is finished, not waiting to happen.
  if (index < current || (index === current && current === ENQUIRY_TRACKER_STAGES.length - 1)) return 'done'
  return index === current ? 'current' : ''
}

const NEXT_STEP_TEXT = {
  received: 'Our team will review your enquiry next.',
  in_review: 'Our team is checking your details.',
  documents: 'We are collecting the documents for your loan.',
  with_lender: 'The lender is assessing your application.',
  sanctioned: 'Your loan is approved. Disbursal is the next step.',
  disbursed: 'The loan amount has been paid out.',
  closed: 'This enquiry is no longer active.',
  not_proceeding: 'This enquiry is no longer active.',
}

export function getNextStepText(enquiry) {
  if (enquiry.action_needed) return 'Our team will contact you directly.'
  return NEXT_STEP_TEXT[enquiry.stage] ?? 'Open the details to see where this enquiry stands.'
}

export function getHeroSummary(items = []) {
  if (!items.length) return 'Tell us what you need and we will take it from there.'

  const active = groupEnquiries(items).in_progress.length
  const waiting = items.filter(item => item.action_needed).length
  const parts = [
    active ? `${active} ${active === 1 ? 'enquiry' : 'enquiries'} in progress` : 'No enquiries in progress right now',
  ]
  if (waiting) parts.push(`${waiting} waiting on you`)
  return parts.join(' · ')
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  return hour < 17 ? 'Good afternoon' : 'Good evening'
}
