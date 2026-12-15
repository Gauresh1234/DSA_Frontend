const stepFields = [
  ['product', 'amount', 'tenure', 'city', 'mobile'],
  ['consent', 'phoneVerified'],
  ['firstName', 'lastName', 'email'],
  ['documents'],
  ['employment', 'employer', 'income'],
  ['propertyName', 'propertyValue'],
  [],
  [],
  [],
  ['confirmed'],
]

export function getEnquiryProgress(enquiry) {
  if (!enquiry) return 0
  if (enquiry.status && enquiry.status !== 'draft') return 100
  const currentStep = Math.max(0, Math.min(10, Number(enquiry.currentStep) || 0))
  if (currentStep >= 10) return 100

  const form = enquiry.formData || {}
  let completion = 0
  if (currentStep === 5 && !['Home loan', 'Loan against property', 'Balance transfer'].includes(form.product)) {
    completion = 1
  } else if (currentStep === 7) {
    completion = Math.min(1, (enquiry.documents?.length || 0) / 3)
  } else if ([6, 8].includes(currentStep)) {
    completion = 1
  } else {
    const fields = stepFields[currentStep] || []
    if (fields.length) completion = fields.filter(key => String(form[key] ?? '').trim()).length / fields.length
  }

  return Math.min(100, Math.round(((currentStep + completion) / 10) * 100))
}

export function getEnquiryStage(status) {
  return ({ draft: -1, submitted: 0, documents_verified: 1, with_lender: 2, sanctioned: 3, disbursed: 4 })[status] ?? -1
}

export function maskPan(pan) {
  const value = String(pan ?? '').trim()
  if (!value) return ''
  if (value.length <= 4) return '*'.repeat(value.length)
  return `${'*'.repeat(value.length - 4)}${value.slice(-4)}`
}
