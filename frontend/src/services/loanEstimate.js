/*
 * Sums behind the landing page calculator. Illustrative only: nothing here is
 * an offer, and nothing is sent to the server.
 */

/* Part of the monthly income that all EMIs together may use. */
export const EMI_SHARE_OF_INCOME = 0.5

/* Eligible amounts are rounded down to this, so the EMI always fits. */
const AMOUNT_STEP = 10000

export const ESTIMATE_LIMITS = {
  income: { min: 15000, max: 500000, step: 5000 },
  existingEmi: { min: 0, max: 200000, step: 1000 },
  amount: { min: 100000, max: 30000000, step: 50000 },
  rate: { min: 6, max: 18, step: 0.05, decimals: 2 },
  years: { min: 1, max: 30, step: 1 },
}

/* Loan that an EMI of ₹1 repays over the tenure. */
function repayableFactor(rate, years) {
  const months = years * 12
  const monthlyRate = rate / 12 / 100
  return monthlyRate === 0 ? months : (1 - (1 + monthlyRate) ** -months) / monthlyRate
}

export function calculateEmi({ amount, rate, years }) {
  const months = years * 12
  const monthly = amount / repayableFactor(rate, years)
  const total = monthly * months
  return { months, monthly, total, interest: total - amount }
}

export function estimateEligibility({ income, existingEmi, rate, years }) {
  const emiRoom = Math.max(0, income * EMI_SHARE_OF_INCOME - existingEmi)
  const amount = Math.floor((emiRoom * repayableFactor(rate, years)) / AMOUNT_STEP) * AMOUNT_STEP
  return { emiRoom, amount }
}

const rupee = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatRupees(value) {
  return rupee.format(Math.round(value))
}

/* Rounded for a headline figure, unlike the exact formatLoanAmount. */
export function formatApproxAmount(value) {
  const lakh = Math.round(value / 10000) / 10
  if (lakh >= 100) return `₹${Math.round(value / 100000) / 100} crore`
  if (lakh >= 1) return `₹${lakh} lakh`
  return formatRupees(value)
}

/* Typed text to a number inside the limits; unusable text keeps the old value. */
export function parseEstimateInput(text, { min, max, decimals = 0 }, fallback) {
  const value = Number.parseFloat(String(text).replace(/[^\d.]/g, ''))
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Number(value.toFixed(decimals))))
}

/* Query for /enquiries/new, which already fills its form from these. */
export function buildEnquiryQuery({ amount, years }) {
  const query = {}
  if (amount > 0) query.amount = String(Math.round(amount))
  query.years = String(years)
  return query
}
