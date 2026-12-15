import { FRAPPE_DOCTYPES, FRAPPE_FIELDS } from '../config/frappeSchema.js'

const documentCache = new Map()

export class FrappeRequestError extends Error {
  constructor(message, status = 0, details = '') {
    super(message)
    this.name = 'FrappeRequestError'
    this.status = status
    this.details = details
  }
}

function csrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

function unwrap(payload) {
  return payload && Object.prototype.hasOwnProperty.call(payload, 'message') ? payload.message : payload
}

export async function frappeRequest(path, { siteUrl = '', apiKey = '', apiSecret = '', method = 'GET', body, onActivity } = {}) {
  const base = (siteUrl || window.location.origin).replace(/\/$/, '')
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (apiKey && apiSecret) headers.Authorization = `token ${apiKey}:${apiSecret}`
  if (method !== 'GET' && csrfToken()) headers['X-Frappe-CSRF-Token'] = csrfToken()

  onActivity?.({ method, path, status: 'Loading' })
  let response
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    onActivity?.({ method, path, status: 'Network error' })
    throw new FrappeRequestError('Could not reach Frappe. Check the site URL and CORS settings.', 0, error.message)
  }

  let payload = {}
  try { payload = await response.json() } catch { /* Frappe can return empty success responses. */ }
  onActivity?.({ method, path, status: response.status })

  if (response.status === 401 || response.status === 403) {
    if (response.status === 401 && !apiKey && !apiSecret) {
      const redirect = `${window.location.pathname}${window.location.search}${window.location.hash}`
      window.location.assign(`${base}/login?redirect-to=${encodeURIComponent(redirect || '/dashboards')}`)
    }
    throw new FrappeRequestError('Your session does not have permission to use this dashboard.', response.status, payload?._server_messages || '')
  }
  if (!response.ok) {
    const serverMessage = payload?._server_messages || payload?.exception || payload?.message || ''
    throw new FrappeRequestError(response.status === 417 ? 'Frappe could not complete this request.' : `Frappe returned ${response.status}.`, response.status, String(serverMessage))
  }
  return unwrap(payload)
}

export async function getSignedInUser(config) {
  return frappeRequest('/api/method/frappe.auth.get_logged_user', config)
}

export async function getFrappeRoles(config) {
  const roles = await frappeRequest('/api/method/frappe.core.doctype.user.user.get_roles', config)
  return Array.isArray(roles) ? roles : roles?.roles || []
}

export async function getPersonaContext(config) {
  return frappeRequest('/api/method/dsa_dashboards.api.get_persona_context', config)
}

export async function getFrappeDashboards(config) {
  const fields = encodeURIComponent(JSON.stringify([
    FRAPPE_FIELDS.name,
    FRAPPE_FIELDS.module,
    FRAPPE_FIELDS.isDefault,
  ]))
  const response = await frappeRequest(`/api/resource/${encodeURIComponent(FRAPPE_DOCTYPES.dashboard)}?fields=${fields}&limit_page_length=100`, config)
  return Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : []
}

function cachedDoc(doctype, name, config) {
  const key = `${config.siteUrl || window.location.origin}:${doctype}:${name}`
  if (!documentCache.has(key)) {
    documentCache.set(key, frappeRequest(`/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`, config)
      .then(response => response?.data || response)
      .catch(error => { documentCache.delete(key); throw error }))
  }
  return documentCache.get(key)
}

export function getDashboardDoc(name, config) { return cachedDoc(FRAPPE_DOCTYPES.dashboard, name, config) }
export function getNumberCardDoc(name, config) { return cachedDoc(FRAPPE_DOCTYPES.numberCard, name, config) }
export function getDashboardChartDoc(name, config) { return cachedDoc(FRAPPE_DOCTYPES.dashboardChart, name, config) }

export async function getNumberCardValue(doc, filters, config) {
  const result = await frappeRequest('/api/method/frappe.desk.doctype.number_card.number_card.get_result', {
    ...config, method: 'POST', body: { doc, filters },
  })
  return result?.value ?? result?.result ?? result
}

export async function getNumberCardDifference(doc, filters, result, config) {
  const response = await frappeRequest('/api/method/frappe.desk.doctype.number_card.number_card.get_percentage_difference', {
    ...config, method: 'POST', body: { doc, filters, result },
  })
  return response?.value ?? response?.percentage_difference ?? response
}

export async function getDashboardChartData(chartName, filters, time, config) {
  const response = await frappeRequest('/api/method/frappe.desk.doctype.dashboard_chart.dashboard_chart.get', {
    ...config,
    method: 'POST',
    body: {
      [FRAPPE_FIELDS.chartName]: chartName,
      filters,
      [FRAPPE_FIELDS.timespan]: time.timespan,
      [FRAPPE_FIELDS.timeInterval]: time.interval,
      [FRAPPE_FIELDS.fromDateSnake]: time.fromDate,
      [FRAPPE_FIELDS.toDateSnake]: time.toDate,
      refresh: 1,
    },
  })
  return response?.message || response?.data || response
}

export function clearFrappeDocumentCache() { documentCache.clear() }
