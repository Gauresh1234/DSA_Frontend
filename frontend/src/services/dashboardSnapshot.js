/*
 * What the dashboard showed last, so returning to it is instant and lands on the
 * same filter and scroll position. Held in memory only, and cleared on login and
 * logout so one customer never sees another's list.
 */
let snapshot = null
let scrollTop = 0
let token = 0

export function clearDashboardSnapshot() {
  snapshot = null
  scrollTop = 0
  token += 1
}

/* Take this before loading; a save with a token from before a clear is ignored. */
export function getSnapshotToken() {
  return token
}

export function saveDashboardSnapshot(data, savedToken) {
  if (savedToken !== token) return
  snapshot = { ...data }
}

export function readDashboardSnapshot() {
  return snapshot
}

/* After a profile change, so the dashboard does not greet with the old name. */
export function updateSnapshotCustomer(customer) {
  if (snapshot) snapshot.customer = customer
}

export function rememberDashboardGroup(group) {
  if (snapshot) snapshot.group = group
}

export function rememberDashboardScroll(top) {
  scrollTop = top
}

export function getDashboardScrollTarget(to, from, savedPosition) {
  // A link to a section scrolls itself once the page has its data, and tidying
  // the address afterwards must not move the page again.
  if (to.name === 'CustomerDashboard' && (to.hash || from.name === to.name)) return false
  if (savedPosition) return savedPosition
  if (to.name === 'CustomerDashboard' && from.name === 'EnquiryDetails') return { top: scrollTop }
  return { top: 0 }
}
