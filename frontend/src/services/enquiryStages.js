export const ENQUIRY_TRACKER_STAGES = [
  { key: 'received', label: 'Received' },
  { key: 'in_review', label: 'In review' },
  { key: 'documents', label: 'Documents' },
  { key: 'with_lender', label: 'With lender' },
  { key: 'sanctioned', label: 'Sanctioned' },
  { key: 'disbursed', label: 'Disbursed' },
]

export const OUTCOME_STAGE_LABELS = {
  closed: 'Closed',
  not_proceeding: 'Not going ahead',
}

export function isOutcomeStage(stage) {
  return stage === 'closed' || stage === 'not_proceeding'
}

export function getStageTrackerIndex(stage) {
  if (!stage || isOutcomeStage(stage)) return -1
  return ENQUIRY_TRACKER_STAGES.findIndex(item => item.key === stage)
}

export function getStageLabel(enquiry) {
  if (!enquiry || typeof enquiry !== 'object') return 'Received'
  if (typeof enquiry.stage_label === 'string' && enquiry.stage_label.trim()) {
    return enquiry.stage_label.trim()
  }
  if (OUTCOME_STAGE_LABELS[enquiry.stage]) {
    return OUTCOME_STAGE_LABELS[enquiry.stage]
  }
  const match = ENQUIRY_TRACKER_STAGES.find(item => item.key === enquiry.stage)
  return match ? match.label : 'Received'
}

export function getStageBadgeVariant(enquiry) {
  if (!enquiry) return 'info'
  if (enquiry.action_needed) return 'wait'
  if (enquiry.stage === 'disbursed' || enquiry.stage === 'sanctioned') return 'ok'
  if (isOutcomeStage(enquiry.stage)) return 'later'
  return 'info'
}

export function computeEnquiryKpis(items = []) {
  const records = Array.isArray(items) ? items : []
  let actionNeeded = 0
  let disbursed = 0
  let requestedAmount = 0

  for (const item of records) {
    if (item?.action_needed) actionNeeded += 1
    if (item?.stage === 'disbursed') disbursed += 1
    const amt = Number(item?.amount)
    if (Number.isFinite(amt) && amt > 0) {
      requestedAmount += amt
    }
  }

  return {
    total: records.length,
    actionNeeded,
    disbursed,
    requestedAmount,
  }
}
