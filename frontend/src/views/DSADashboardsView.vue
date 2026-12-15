<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  createInitialDashboardFilters,
  FRAPPE_DOCTYPES,
  FRAPPE_FIELDS,
  FRAPPE_ROLES,
} from '@/config/frappeSchema'
import { buildDemoDashboard, dashboardByName, dashboards, personaForRoles, personas } from '@/data/dsaDashboards'
import FinConnectLogo from '@/components/auth/FinConnectLogo.vue'
import {
  FrappeRequestError, frappeRequest, getDashboardChartDoc,
  getDashboardChartData, getDashboardDoc, getFrappeDashboards, getFrappeRoles,
  getSignedInUser, getNumberCardDifference, getNumberCardDoc, getNumberCardValue,
  getPersonaContext,
} from '@/services/frappeDashboardApi'

const safeRead = (key, fallback = null) => {
  try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value) } catch { return fallback }
}
const safeWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage is optional */ } }
const configuredDemoMode = import.meta.env.VITE_FRAPPE_DEMO_MODE
const storedSampleMode = safeRead('dsa-dashboard-sample-mode', null)
const sampleMode = ref(typeof storedSampleMode === 'boolean' ? storedSampleMode : configuredDemoMode === 'true')
const theme = ref(safeRead('dsa-dashboard-theme', 'system'))
const siteUrl = ref(safeRead('dsa-dashboard-site', import.meta.env.VITE_FRAPPE_SITE_URL || ''))
const apiKey = ref(safeRead('dsa-dashboard-api-key', ''))
const apiSecret = ref('')
const rememberConnection = ref(Boolean(siteUrl.value || apiKey.value))
const activeUser = ref({ id: '', name: '', roles: [] })
const availablePersonas = ref([])
const activePersona = ref(null)
const frappeDashboardNames = ref([])
const connectionStatus = ref('Connecting')
const connectionError = ref('')
const connectionHelp = ref(false)
const loading = ref(false)
const settingsOpen = ref(false)
const mobileNavOpen = ref(false)
const unauthorizedDashboard = ref('')
const savedViews = ref([])
const activeSavedView = ref('')
const activityLog = ref([])
const cardWidgets = ref([])
const chartWidgets = ref([])
const syncedAt = ref(null)
const drilldownMessage = ref('')
const dashboardSearch = ref('')
const reloadTimer = ref(null)
const visibleRefreshTimer = ref(null)
const currentFilters = ref(createInitialDashboardFilters())

const activeDashboard = computed(() => dashboardByName(unauthorizedDashboard.value || currentDashboardName.value))
const currentDashboardName = ref('Business Overview')
const isSystemManager = computed(() => activeUser.value.roles.includes(FRAPPE_ROLES.systemManager) || activePersona.value?.role === FRAPPE_ROLES.systemManager)
const allowedDashboardList = computed(() => {
  if (!activePersona.value) return []
  const names = activePersona.value.allowed || []
  const visible = isSystemManager.value ? dashboards : dashboards.filter(item => names.includes(item.name))
  if (!sampleMode.value && frappeDashboardNames.value.length) {
    return visible.filter(item => frappeDashboardNames.value.includes(item.name))
  }
  return visible
})
const shownDashboards = computed(() => allowedDashboardList.value.filter(item => item.name.toLowerCase().includes(dashboardSearch.value.trim().toLowerCase())))
const dashboardFilterNames = computed(() => ['Timespan', 'Interval', FRAPPE_FIELDS.companyFilter, ...(activeDashboard.value?.filters || [])])
const syncedLabel = computed(() => syncedAt.value ? `Synced ${new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' }).format(syncedAt.value)}` : 'Not synced yet')
const currentSiteLabel = computed(() => siteUrl.value || window.location.origin)
const currentYear = new Date().getFullYear()
const chartColors = ['#1D4ED8', '#93B4F5', '#16A34A', '#F59E0B', '#94A3B8']
const optionMap = {
  Timespan: ['Last Month', 'Last Quarter', 'Last 6 Months', 'Last Year', 'Custom range'],
  Interval: ['Weekly', 'Monthly', 'Quarterly'],
  [FRAPPE_FIELDS.companyFilter]: ['All companies', 'FinConnect Lending', 'FinConnect West', 'FinConnect South'],
  [FRAPPE_FIELDS.product]: ['All products', 'Home loan', 'Personal loan', 'Loan against property', 'Business loan', 'Vehicle loan'],
  [FRAPPE_FIELDS.branch]: ['All branches', 'Mumbai', 'Pune', 'Bengaluru', 'Delhi'],
  [FRAPPE_FIELDS.lender]: ['All lenders', 'Lender A', 'Lender B', 'Lender C', 'Lender D'],
  [FRAPPE_FIELDS.team]: ['My team', 'North team', 'West team', 'South team'],
  [FRAPPE_FIELDS.advisor]: ['All advisors', 'Neha Kulkarni', 'Aarav Shah', 'Riya Nair', 'Kabir Joshi'],
  [FRAPPE_FIELDS.documentTypeFilter]: ['All documents', 'Identity', 'Income proof', 'Property', 'Bank statement'],
  [FRAPPE_FIELDS.partner]: ['All partners', 'Sea View Residency', 'Prime CA Group', 'Homewise Connectors'],
  [FRAPPE_FIELDS.partnerType]: ['All types', 'Builder', 'CA', 'Connector', 'Corporate'],
  [FRAPPE_FIELDS.city]: ['All cities', 'Mumbai', 'Pune', 'Bengaluru', 'Delhi'],
  [FRAPPE_FIELDS.invoiceStatus]: ['All statuses', 'Pending', 'Approved', 'Paid', 'Overdue'],
}

function config() {
  return { siteUrl: siteUrl.value.trim(), apiKey: apiKey.value.trim(), apiSecret: apiSecret.value, onActivity: recordActivity }
}

function recordActivity(item) {
  if (!isSystemManager.value) return
  activityLog.value = [{ ...item, at: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }, ...activityLog.value].slice(0, 30)
}

function personaKey() { return `${activeUser.value.id}:${activePersona.value?.name || 'none'}` }
function viewStorageKey() { return `dsa-dashboard-views:${personaKey()}` }
function lastDashboardKey() { return `dsa-dashboard-last:${personaKey()}` }

function allowedForPersona(persona, dashboardName) {
  return Boolean(persona && (persona.role === FRAPPE_ROLES.systemManager || persona.allowed?.includes(dashboardName)))
}

function applyPersonaDefaults(persona) {
  const defaults = persona?.default_filters || persona?.defaultFilters || {}
  for (const [key, value] of Object.entries(defaults)) {
    const resolved = String(value).replaceAll('{{user}}', activeUser.value.id).replaceAll('{{company}}', activeUser.value.company || '').replaceAll('{{team}}', activeUser.value.team || '')
    if (key.toLowerCase().includes('advisor') || key.toLowerCase() === 'owner') currentFilters.value.Advisor = resolved
    else if (key.toLowerCase().includes('team')) currentFilters.value.Team = resolved
    else if (key.toLowerCase().includes('company')) currentFilters.value.Company = resolved
    else currentFilters.value[key] = resolved
  }
}

function pickPersonaLanding(persona) {
  const slug = window.location.hash.replace(/^#/, '')
  const deepLink = dashboardByName(slug)
  const saved = safeRead(lastDashboardKey(), '')
  const candidates = [deepLink?.name, saved, persona.home, 'Business Overview']
  const next = candidates.find(name => name && allowedForPersona(persona, name)) || persona.allowed?.[0] || persona.home
  unauthorizedDashboard.value = deepLink && !allowedForPersona(persona, deepLink.name) ? deepLink.name : ''
  currentDashboardName.value = unauthorizedDashboard.value || next || 'Business Overview'
  safeWrite(lastDashboardKey(), currentDashboardName.value)
  applyPersonaDefaults(persona)
  restoreSavedViews()
}

function restoreSavedViews() {
  const saved = safeRead(viewStorageKey(), [])
  savedViews.value = Array.isArray(saved) ? saved : []
}

function readFrappeContext(context, roles) {
  const userRoles = context?.roles || roles || []
  activeUser.value = {
    id: context?.user || 'Guest',
    name: context?.full_name || context?.fullName || context?.user?.split('@')[0] || 'Frappe user',
    roles: userRoles,
    company: context?.company || '',
  }
  let matched = personaForRoles(userRoles)
  const apiPersonas = Array.isArray(context?.personas) ? context.personas : []
  if (apiPersonas.length) {
    matched = apiPersonas.map((item, index) => {
      const mapped = personas.find(persona => persona.name === item.name || persona.role === item.role)
      return {
        ...(mapped || {}),
        name: item.name || mapped?.name || 'DSA user',
        role: item.role || mapped?.role || '',
        priority: item.priority ?? mapped?.priority ?? index + 1,
        home: item.home_dashboard || item.homeDashboard || mapped?.home || 'Business Overview',
        allowed: item.allowed_dashboards || item.allowedDashboards || mapped?.allowed || [],
        default_filters: item.default_filters || item.defaultFilters || {},
        locked_filters: item.locked_filters || item.lockedFilters || [],
      }
    }).sort((a, b) => a.priority - b.priority)
  }
  if (userRoles.includes(FRAPPE_ROLES.systemManager) && !matched.some(item => item.role === FRAPPE_ROLES.systemManager)) matched.unshift(personas[0])
  availablePersonas.value = matched
  const previous = safeRead(`dsa-active-persona:${activeUser.value.id}`, '')
  const requested = context?.active_persona || context?.activePersona || previous
  activePersona.value = matched.find(item => item.name === requested) || matched[0] || null
}

async function bootstrapLive() {
  connectionStatus.value = 'Connecting'
  connectionError.value = ''
  connectionHelp.value = false
  try {
    await getSignedInUser(config())
    let context = null
    try { context = await getPersonaContext(config()) } catch (error) {
      if (!(error instanceof FrappeRequestError) || ![404, 417].includes(error.status)) throw error
    }
    let roles = context?.roles || []
    if (!context?.personas?.length || !roles.length) roles = await getFrappeRoles(config())
    readFrappeContext(context, roles)
    const records = await getFrappeDashboards(config())
    frappeDashboardNames.value = records.map(item => item.name)
    connectionStatus.value = 'Connected'
    if (!activePersona.value) {
      currentDashboardName.value = ''
      return
    }
    pickPersonaLanding(activePersona.value)
    await loadDashboard()
  } catch (error) {
    if (error.status === 401 && !apiKey.value.trim() && !apiSecret.value) {
      return
    }
    connectionStatus.value = 'Offline'
    connectionError.value = error.details ? `${error.message} ${error.details}` : (error.message || 'Could not reach the Frappe server.')
    connectionHelp.value = error.status === 0
  }
}

function clearSampleState() {
  activeUser.value = { id: '', name: '', roles: [] }
  availablePersonas.value = []
  activePersona.value = null
  frappeDashboardNames.value = []
  unauthorizedDashboard.value = ''
  cardWidgets.value = []
  chartWidgets.value = []
  syncedAt.value = null
  drilldownMessage.value = ''
}

function enterSampleMode() {
  sampleMode.value = true
  safeWrite('dsa-dashboard-sample-mode', true)
  activeUser.value = { id: '', name: 'Preview account', company: '', roles: [] }
  availablePersonas.value = personas
  const desired = safeRead('dsa-preview-persona', 'System admin')
  activePersona.value = personas.find(item => item.name === desired) || personas[0]
  activeUser.value.roles = activePersona.value.role ? [activePersona.value.role] : []
  connectionStatus.value = 'Sample data'
  connectionError.value = ''
  frappeDashboardNames.value = dashboards.map(item => item.name)
  pickPersonaLanding(activePersona.value)
  loadDashboard()
}

async function loadDashboard() {
  if (!activeDashboard.value || unauthorizedDashboard.value || !allowedForPersona(activePersona.value, currentDashboardName.value)) return
  clearTimeout(reloadTimer.value)
  loading.value = true
  drilldownMessage.value = ''
  const localConfig = dashboardByName(currentDashboardName.value)
  cardWidgets.value = localConfig.cards.map((item, index) => ({ ...item, value: 0, change: 0, key: `${item.title}-${index}`, state: 'loading' }))
  chartWidgets.value = localConfig.charts.map((item, index) => ({ ...item, key: `${item.title}-${index}`, state: 'loading', datasets: [], labels: item.labels }))

  if (sampleMode.value) {
    await new Promise(resolve => setTimeout(resolve, 150))
    const demoDashboard = buildDemoDashboard(localConfig)
    const periodScale = currentFilters.value.timespan === 'Last Month' ? 0.35 : currentFilters.value.timespan === 'Last Year' ? 1.7 : currentFilters.value.timespan === 'Last 6 Months' ? 1.3 : 1
    cardWidgets.value = demoDashboard.cards.map((item, index) => ({
      ...item,
      key: `${item.title}-${index}`,
      value: typeof item.value === 'number' && ['number', 'rupee'].includes(item.format)
        ? Math.round(item.value * periodScale)
        : item.value,
      state: 'ready',
    }))
    chartWidgets.value = demoDashboard.charts.map((item, index) => ({
      ...item,
      key: `${item.title}-${index}`,
      state: item.datasets?.length ? 'ready' : 'empty',
    }))
    connectionStatus.value = 'Sample data'
    syncedAt.value = new Date()
    loading.value = false
    return
  }

  try {
    const dashboardDoc = await getDashboardDoc(currentDashboardName.value, config())
    const rawCards = Array.isArray(dashboardDoc.cards) ? dashboardDoc.cards : []
    const rawCharts = Array.isArray(dashboardDoc.charts) ? dashboardDoc.charts : []
    const remoteCards = rawCards.map(item => typeof item === 'string' ? item : item.card || item.name).filter(Boolean)
    const remoteCharts = rawCharts.map(item => ({ name: typeof item === 'string' ? item : item.chart || item.name, width: typeof item === 'object' ? item.width : 'Half' })).filter(item => item.name)

    cardWidgets.value = await Promise.all(remoteCards.map(async (name, index) => {
      try {
        const doc = await getNumberCardDoc(name, config())
        const value = await getNumberCardValue(doc, apiFilters(), config())
        let change = null
        try { change = await getNumberCardDifference(doc, apiFilters(), value, config()) } catch { /* change is optional */ }
        const localMeta = localConfig.cards.find(item => item.title === doc[FRAPPE_FIELDS.label] || item.title === doc[FRAPPE_FIELDS.name])
        const description = String(doc[FRAPPE_FIELDS.description] || '')
        return { ...localMeta, key: `${name}-${index}`, name, title: doc[FRAPPE_FIELDS.label] || doc[FRAPPE_FIELDS.name] || name, value: parseCardValue(value), change: parseCardValue(change), format: localMeta?.format || inferFormat(doc), doctype: doc[FRAPPE_FIELDS.documentType] || localMeta?.doctype || FRAPPE_DOCTYPES.loanEnquiry, lowerIsBetter: localMeta?.lowerIsBetter || /lower[_ ]is[_ ]better/i.test(description), state: 'ready' }
      } catch (error) {
        return { key: `${name}-${index}`, name, title: name, state: 'error', error: widgetError(error, FRAPPE_DOCTYPES.numberCard, name) }
      }
    }))

    const timeFilters = timeRequest()
    chartWidgets.value = await Promise.all(remoteCharts.map(async (item, index) => {
      try {
        const doc = await getDashboardChartDoc(item.name, config())
        const result = await getDashboardChartData(item.name, apiFilters(), timeFilters, config())
        const normalized = normalizeChartData(result, doc)
        return { key: `${item.name}-${index}`, name: item.name, title: doc[FRAPPE_FIELDS.chartName] || doc[FRAPPE_FIELDS.name] || item.name, type: doc[FRAPPE_FIELDS.chartType] || doc[FRAPPE_FIELDS.type] || 'Bar', width: item.width, ...normalized, state: normalized.datasets.length ? 'ready' : 'empty' }
      } catch (error) {
        return { key: `${item.name}-${index}`, name: item.name, title: item.name, type: 'Bar', width: item.width, labels: [], datasets: [], state: 'error', error: widgetError(error, FRAPPE_DOCTYPES.dashboardChart, item.name) }
      }
    }))
    syncedAt.value = new Date()
    connectionStatus.value = 'Connected'
    connectionError.value = ''
  } catch (error) {
    connectionStatus.value = 'Offline'
    connectionError.value = error.details || error.message
    connectionHelp.value = error.status === 0
    cardWidgets.value = cardWidgets.value.map(widget => widget.state === 'loading'
      ? { ...widget, state: 'error', error: widgetError(error, 'Number Card', widget.title) }
      : widget)
    chartWidgets.value = chartWidgets.value.map(widget => widget.state === 'loading'
      ? { ...widget, state: 'error', error: widgetError(error, 'Dashboard Chart', widget.title) }
      : widget)
  } finally {
    loading.value = false
  }
}

function parseCardValue(value) {
  if (value && typeof value === 'object') return Number(value.value ?? value.result ?? 0)
  return Number(value ?? 0)
}
function inferFormat(doc) {
  const fieldtype = String(doc.currency || doc.fieldtype || doc.number_card_type || '').toLowerCase()
  if (fieldtype.includes('currency') || doc.currency) return 'rupee'
  if (fieldtype.includes('percent')) return 'percent'
  if (fieldtype.includes('day')) return 'days'
  return 'number'
}
function widgetError(error, type, name) {
  if (error.status === 403) return `You don't have access to ${type} ${name}. Ask your admin.`
  if (error.status === 417) return error.details || 'Frappe could not complete this request.'
  if (error.status === 0) return 'Network or CORS error. Check the site URL and CORS settings, then retry.'
  return error.details || error.message || 'This widget could not be loaded.'
}
function normalizeChartData(data, doc) {
  const source = data?.data || data || {}
  const labels = source.labels || data?.labels || doc?.labels || []
  const rawDatasets = source.datasets || data?.datasets || []
  const datasets = rawDatasets.map((item, index) => ({ name: item.name || item.label || `Series ${index + 1}`, values: (item.values || item.data || []).map(value => Number(value) || 0) }))
  return { labels, datasets }
}
function timeRequest() {
  const now = new Date()
  if (currentFilters.value.timespan === 'Custom range' && currentFilters.value.fromDate && currentFilters.value.toDate) {
    return { timespan: currentFilters.value.timespan, interval: currentFilters.value.interval, fromDate: currentFilters.value.fromDate, toDate: currentFilters.value.toDate }
  }
  const months = currentFilters.value.timespan === 'Last Month' ? 1 : currentFilters.value.timespan === 'Last 6 Months' ? 6 : currentFilters.value.timespan === 'Last Year' ? 12 : 3
  const from = new Date(now.getFullYear(), now.getMonth() - months, now.getDate())
  return { timespan: currentFilters.value.timespan, interval: currentFilters.value.interval, fromDate: from.toISOString().slice(0, 10), toDate: now.toISOString().slice(0, 10) }
}

function formatValue(value, format = 'number') {
  const number = Number(value) || 0
  if (format === 'percent') return `${Math.round(number)}%`
  if (format === 'days') return `${number.toFixed(1)} days`
  if (format === 'rupee') {
    if (Math.abs(number) >= 10_000_000) return `₹${(number / 10_000_000).toFixed(2)} cr`
    if (Math.abs(number) >= 100_000) return `₹${(number / 100_000).toFixed(1)} L`
    return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(number)}`
  }
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(number)
}
function isPositiveChange(widget) {
  const change = Number(widget.change) || 0
  return widget.lowerIsBetter ? change < 0 : change >= 0
}
function changeLabel(widget) { const change = Number(widget.change) || 0; return `${change > 0 ? '+' : ''}${change}%` }
function cardHref(widget) {
  const doctype = widget.doctype || FRAPPE_DOCTYPES.loanEnquiry
  const slug = doctype.toLowerCase().replaceAll(' ', '-')
  const filters = { ...lockedFilters(), ...currentFilters.value }
  return `${(siteUrl.value || window.location.origin).replace(/\/$/, '')}/app/${slug}?${encodeURIComponent(JSON.stringify(filters))}`
}
function lockedFilters() {
  if (activeDashboard.value?.slug === 'my-pipeline') return { [FRAPPE_FIELDS.owner]: activeUser.value.id }
  if (activeDashboard.value?.slug === 'my-referrals') return { [FRAPPE_FIELDS.partnerKey]: activeUser.value.id }
  const output = {}
  for (const item of activePersona.value?.locked_filters || []) {
    const value = currentFilters.value[item] ?? activePersona.value.default_filters?.[item]
    if (value !== undefined) output[item] = value
  }
  return output
}
function apiFilters() {
  const defaults = activePersona.value?.default_filters || activePersona.value?.defaultFilters || {}
  const resolved = Object.fromEntries(Object.entries(defaults).map(([key, value]) => [
    key,
    String(value).replaceAll('{{user}}', activeUser.value.id).replaceAll('{{company}}', activeUser.value.company || '').replaceAll('{{team}}', activeUser.value.team || ''),
  ]))
  return { ...currentFilters.value, ...resolved, ...lockedFilters() }
}
function openCard(widget) {
  if (sampleMode.value) { drilldownMessage.value = `Sample data is illustrative. Connect to Frappe to open ${widget.doctype || FRAPPE_DOCTYPES.loanEnquiry} records.`; return }
  window.open(cardHref(widget), '_blank', 'noopener,noreferrer')
}
function openChartDrilldown(widget, label) {
  if (sampleMode.value) { drilldownMessage.value = `Sample data is illustrative. Connect to Frappe to open ${label} records.`; return }
  const href = cardHref({ doctype: widget.doctype || FRAPPE_DOCTYPES.loanEnquiry })
  const filters = { ...lockedFilters(), ...(widget.filterField ? { [widget.filterField]: label } : { [FRAPPE_FIELDS.status]: label }) }
  window.open(`${href.split('?')[0]}?${encodeURIComponent(JSON.stringify(filters))}`, '_blank', 'noopener,noreferrer')
}

function selectDashboard(item) {
  if (!allowedForPersona(activePersona.value, item.name)) {
    unauthorizedDashboard.value = item.name
    mobileNavOpen.value = false
    return
  }
  unauthorizedDashboard.value = ''
  currentDashboardName.value = item.name
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${item.slug}`)
  safeWrite(lastDashboardKey(), item.name)
  mobileNavOpen.value = false
  loadDashboard()
}
function homeDashboard() {
  unauthorizedDashboard.value = ''
  const home = dashboardByName(activePersona.value?.home)
  if (home) selectDashboard(home)
}
function onHashChange() {
  const found = dashboardByName(window.location.hash.replace(/^#/, ''))
  if (!found) return
  if (!allowedForPersona(activePersona.value, found.name)) {
    unauthorizedDashboard.value = found.name
    return
  }
  unauthorizedDashboard.value = ''
  currentDashboardName.value = found.name
  safeWrite(lastDashboardKey(), found.name)
  loadDashboard()
}
function switchPersona(name) {
  const next = availablePersonas.value.find(item => item.name === name)
  if (!next) return
  activePersona.value = next
  if (sampleMode.value) activeUser.value.roles = next.role ? [next.role] : []
  safeWrite(`dsa-active-persona:${activeUser.value.id}`, next.name)
  unauthorizedDashboard.value = ''
  currentDashboardName.value = next.home || 'Business Overview'
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${dashboardByName(currentDashboardName.value)?.slug || ''}`)
  applyPersonaDefaults(next)
  restoreSavedViews()
  if (!sampleMode.value) {
    frappeRequest('/api/method/frappe.defaults.set_user_default', { ...config(), method: 'POST', body: { key: FRAPPE_FIELDS.activePersonaDefaultKey, value: next.name } }).catch(() => {})
  }
  loadDashboard()
}
function onFilterChange() {
  clearTimeout(reloadTimer.value)
  reloadTimer.value = setTimeout(() => loadDashboard(), 300)
}
function saveView() {
  const name = window.prompt('Name this saved view')
  if (!name?.trim()) return
  const next = [{ name: name.trim(), filters: { ...currentFilters.value } }, ...savedViews.value.filter(item => item.name !== name.trim())].slice(0, 10)
  savedViews.value = next
  safeWrite(viewStorageKey(), next)
}
function applySavedView(view) {
  activeSavedView.value = view.name
  currentFilters.value = { ...currentFilters.value, ...view.filters }
  onFilterChange()
}
function removeSavedView(name) {
  savedViews.value = savedViews.value.filter(item => item.name !== name)
  safeWrite(viewStorageKey(), savedViews.value)
}
function setSampleMode(value) {
  const enabled = Boolean(value)
  sampleMode.value = enabled
  safeWrite('dsa-dashboard-sample-mode', enabled)
  if (enabled) enterSampleMode()
  else {
    clearSampleState()
    bootstrapLive()
  }
}
function toggleTheme() {
  const next = theme.value === 'light' ? 'dark' : theme.value === 'dark' ? 'system' : 'light'
  theme.value = next
  safeWrite('dsa-dashboard-theme', next)
}
function doLogout() {
  if (sampleMode.value) { setSampleMode(false); return }
  window.location.assign(`${(siteUrl.value || window.location.origin).replace(/\/$/, '')}/api/method/logout?redirect-to=/login`)
}
function saveConnection() {
  if (rememberConnection.value) {
    safeWrite('dsa-dashboard-site', siteUrl.value)
    safeWrite('dsa-dashboard-api-key', apiKey.value)
  } else {
    try { localStorage.removeItem('dsa-dashboard-site'); localStorage.removeItem('dsa-dashboard-api-key') } catch { /* storage is optional */ }
  }
  settingsOpen.value = false
  bootstrapLive()
}
async function testConnection() {
  connectionStatus.value = 'Connecting'
  connectionError.value = ''
  try {
    const user = await getSignedInUser(config())
    activeUser.value.id = user
    connectionStatus.value = 'Connected'
    await bootstrapLive()
  } catch (error) {
    connectionStatus.value = 'Offline'
    connectionError.value = error.details || error.message
    connectionHelp.value = error.status === 0
  }
}
function openFrappeDashboard() {
  const href = `${(siteUrl.value || window.location.origin).replace(/\/$/, '')}/app/dashboard-view/${encodeURIComponent(currentDashboardName.value)}`
  window.open(href, '_blank', 'noopener,noreferrer')
}
function toggleChartTable(widget) { widget.showTable = !widget.showTable }
function chartMax(widget) { return Math.max(1, ...widget.datasets.flatMap(item => item.values || [])) * 1.22 }
function barX(widget, groupIndex, datasetIndex) {
  const groupW = 620 / Math.max(1, widget.labels.length)
  const count = Math.max(1, widget.datasets.length)
  const barW = Math.min(30, groupW * 0.55 / count)
  return 54 + groupIndex * groupW + groupW * 0.5 - (count * barW) / 2 + datasetIndex * barW
}
function barY(widget, value) { return 198 - (Number(value) / chartMax(widget)) * 150 }
function barHeight(widget, value) { return Math.max(2, 198 - barY(widget, value)) }
function linePoints(widget, dataset) {
  const max = chartMax(widget)
  const step = 620 / Math.max(1, widget.labels.length - 1)
  return dataset.values.map((value, index) => `${54 + index * step},${198 - (Number(value) / max) * 150}`).join(' ')
}
function linePointX(widget, index) { return 54 + index * (620 / Math.max(1, widget.labels.length - 1)) }
function linePointY(widget, value) { return 198 - (Number(value) / chartMax(widget)) * 150 }
function chartTotal(widget) { return widget.datasets.flatMap(item => item.values || []).reduce((sum, item) => sum + Number(item || 0), 0) }
function donutLength(widget, value) { return Math.max(0, (Number(value) / Math.max(1, chartTotal(widget))) * (2 * Math.PI * 74)) }
function donutOffset(widget, index) { return -widget.datasets[0].values.slice(0, index).reduce((sum, value) => sum + donutLength(widget, value), 0) }
function donutLabel(widget, index) { return widget.labels?.[index] || `Group ${index + 1}` }
function isDonut(widget) { return ['Donut', 'Pie', 'Percentage'].includes(widget.type) }
function isLine(widget) { return widget.type === 'Line' }
function chartDataValue(widget, dataset, index) { return Number(widget.datasets[dataset]?.values?.[index] || 0) }
function setDateRange(event) { currentFilters.value.fromDate = event.target.value; onFilterChange() }
function onVisibility() {
  clearInterval(visibleRefreshTimer.value)
  if (!document.hidden) visibleRefreshTimer.value = setInterval(() => loadDashboard(), 5 * 60 * 1000)
}

watch(activePersona, persona => { if (persona) restoreSavedViews() })

onMounted(() => {
  document.title = 'FinConnect | DSA Analytics'
  window.addEventListener('hashchange', onHashChange)
  document.addEventListener('visibilitychange', onVisibility)
  onVisibility()
  document.documentElement.dataset.theme = theme.value
  if (sampleMode.value) enterSampleMode()
  else bootstrapLive()
})
onBeforeUnmount(() => {
  document.title = 'FinConnect | Connecting Finance Partners'
  clearTimeout(reloadTimer.value)
  clearInterval(visibleRefreshTimer.value)
  window.removeEventListener('hashchange', onHashChange)
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<template>
  <div class="dsa-app" :data-theme="theme">
    <header class="dsa-topbar">
      <div class="dsa-brand"><FinConnectLogo variant="light" :height="30"/><span class="dsa-brand-divider"></span><span class="dsa-brand-caption">DSA ANALYTICS</span></div>
      <div class="dsa-top-actions">
        <span class="dsa-connection" :class="`is-${connectionStatus.toLowerCase().replaceAll(' ', '-')}`"><span></span>{{ connectionStatus }}</span>
        <label v-if="availablePersonas.length > 1" class="dsa-persona-switch"><span class="sr-only">Choose persona</span><select :value="activePersona?.name" @change="switchPersona($event.target.value)"><option v-for="persona in availablePersonas" :key="persona.name" :value="persona.name">{{ persona.name }}</option></select><b>⌄</b></label>
        <button class="dsa-icon-button" type="button" :aria-label="`Theme: ${theme}`" @click="toggleTheme">{{ theme === 'dark' ? '☾' : theme === 'light' ? '☀' : '◐' }}</button>
        <button class="dsa-user-button" type="button" @click="settingsOpen = !settingsOpen"><span class="dsa-avatar">{{ activeUser.name.split(' ').map(part => part[0]).slice(0, 2).join('') || 'DS' }}</span><span class="dsa-user-name">{{ activeUser.name }}<small>{{ activeUser.id }}</small></span><b>⌄</b></button>
      </div>
    </header>

    <div class="dsa-shell">
      <aside class="dsa-rail" :class="{ 'is-open': mobileNavOpen }">
        <section class="dsa-profile-card">
          <div class="dsa-profile-top"><span class="dsa-avatar dsa-avatar--large">{{ activeUser.name.split(' ').map(part => part[0]).slice(0, 2).join('') || 'DS' }}</span><span class="dsa-profile-state">{{ sampleMode ? 'Preview workspace' : activePersona?.role || 'Frappe user' }}</span></div>
          <strong>{{ activePersona?.name || 'No dashboard access' }}</strong><span>{{ activeUser.name }}</span><small>{{ siteUrl || 'Current Frappe site' }}</small>
        </section>

        <div class="dsa-rail-heading"><span>YOUR DASHBOARDS</span><button type="button" title="Search dashboards" @click="dashboardSearch = dashboardSearch ? '' : ' '">⌕</button></div>
        <label v-if="dashboardSearch" class="dsa-search"><span class="sr-only">Search dashboards</span><input v-model="dashboardSearch" autofocus placeholder="Find a dashboard"></label>
        <nav class="dsa-nav" aria-label="Dashboards">
          <button v-for="dashboard in shownDashboards" :key="dashboard.slug" type="button" class="dsa-nav-item" :class="{ active: dashboard.name === currentDashboardName && !unauthorizedDashboard }" @click="selectDashboard(dashboard)"><span class="dsa-nav-mark">{{ dashboard.name === activePersona?.home ? '⌂' : dashboard.name.slice(0, 1) }}</span><span>{{ dashboard.name }}</span><em v-if="dashboard.name === activePersona?.home">Home</em></button>
          <p v-if="!shownDashboards.length" class="dsa-empty-nav">No dashboards match.</p>
        </nav>

        <div class="dsa-rail-heading dsa-rail-heading--saved"><span>SAVED VIEWS</span><button type="button" title="Save current filters" @click="saveView">＋</button></div>
        <div v-if="savedViews.length" class="dsa-saved-list"><div v-for="view in savedViews" :key="view.name" class="dsa-saved-row"><button type="button" @click="applySavedView(view)">{{ view.name }}</button><button type="button" class="dsa-remove-view" :aria-label="`Delete ${view.name}`" @click="removeSavedView(view.name)">×</button></div></div>
        <p v-else class="dsa-saved-empty">Save the filters you use often.</p>

        <section v-if="isSystemManager" class="dsa-activity-rail"><div class="dsa-rail-heading"><span>API ACTIVITY</span><span class="dsa-live-dot">●</span></div><div v-if="activityLog.length" class="dsa-activity-list"><p v-for="(item, index) in activityLog.slice(0, 5)" :key="`${item.path}-${index}`"><b>{{ item.status }}</b><span>{{ item.path.replace('/api/method/', '') }}</span></p></div><p v-else class="dsa-saved-empty">API requests will appear here.</p></section>
        <button type="button" class="dsa-help-card" @click="settingsOpen = true"><span>?</span><div><strong>Connection settings</strong><small>Manage Frappe API access</small></div><b>→</b></button>
      </aside>

      <main class="dsa-main" :class="{ 'has-mobile-nav': mobileNavOpen }">
        <button class="dsa-mobile-menu" type="button" @click="mobileNavOpen = !mobileNavOpen">☰ <span>Dashboards</span></button>
        <div v-if="!activePersona && !sampleMode && connectionStatus === 'Connecting'" class="dsa-no-access" role="status"><span class="dsa-no-access-icon">◌</span><h1>Connecting to Frappe…</h1><p>Checking your analytics session and dashboard permissions.</p></div>
        <div v-else-if="!activePersona && !sampleMode && connectionError" class="dsa-no-access dsa-connection-error" role="alert"><span class="dsa-no-access-icon">!</span><h1>Could not reach the analytics server</h1><p>{{ connectionError }}</p><p v-if="connectionHelp" class="dsa-cors-note">On the Frappe site, add <code>allow_cors: ["https://your-frontend-domain"]</code> in site_config.json, then restart Frappe.</p><div class="dsa-error-actions"><button type="button" class="dsa-button" @click="bootstrapLive">Retry</button><button type="button" class="dsa-button dsa-button--quiet" @click="settingsOpen = true">Connection settings</button></div></div>
        <div v-else-if="!activePersona && !sampleMode" class="dsa-no-access"><span class="dsa-no-access-icon">⌁</span><h1>Your account has no dashboard access yet.</h1><p>Your roles: {{ activeUser.roles?.length ? activeUser.roles.join(', ') : 'None' }}. Ask your admin to assign a dashboard role.</p><code>{{ activeUser.id }}</code><button type="button" class="dsa-button" @click="settingsOpen = true">Connection settings</button></div>
        <template v-else-if="unauthorizedDashboard">
          <section class="dsa-panel dsa-access-panel"><span class="dsa-access-icon">↗</span><h1>This dashboard isn't part of your view</h1><p>{{ unauthorizedDashboard }} is not available to the {{ activePersona?.name }} persona.</p><button type="button" class="dsa-button" @click="homeDashboard">Go to {{ activePersona?.home || 'your home dashboard' }}</button></section>
        </template>
        <template v-else-if="activeDashboard">
          <div class="dsa-page-heading"><div><div class="dsa-breadcrumb">DSA workspace <span>/</span> {{ activeDashboard.module }}</div><h1>{{ activeDashboard.name }}</h1><p>{{ activeDashboard.description }}</p></div><div class="dsa-heading-meta"><span class="dsa-synced"><i></i>{{ syncedLabel }}</span><button type="button" class="dsa-button dsa-button--quiet" :disabled="loading" @click="loadDashboard"><span :class="{ spinning: loading }">⟳</span> Refresh</button><button type="button" class="dsa-button dsa-button--quiet dsa-open-frappe" @click="openFrappeDashboard">Open in Frappe <span>↗</span></button></div></div>
          <div v-if="sampleMode" class="dsa-inline-alert" role="status"><span>ⓘ</span><div><strong>Sample data</strong> — Illustrative figures for preview only. Switch off sample mode in settings to load live Frappe data.</div><button type="button" class="dsa-link-button" @click="setSampleMode(false)">Switch to live</button></div>

          <section class="dsa-panel dsa-filter-panel" aria-label="Dashboard filters">
            <div class="dsa-filter-title"><span class="dsa-filter-icon">☷</span><strong>Filters</strong><button v-if="activeSavedView" type="button" @click="activeSavedView = ''">{{ activeSavedView }} ×</button></div>
            <div class="dsa-filter-controls">
              <label v-for="filter in dashboardFilterNames" :key="filter" class="dsa-filter-field"><span>{{ filter }}</span><select v-if="filter !== 'Company' && filter !== 'Custom range'" v-model="currentFilters[filter === 'Timespan' ? 'timespan' : filter === 'Interval' ? 'interval' : filter]" :disabled="activePersona?.locked_filters?.includes(filter)" @change="onFilterChange"><option v-for="option in optionMap[filter] || ['All']" :key="option" :value="option.startsWith('All ') ? '' : option">{{ option }}</option></select><input v-else-if="filter === 'Company'" v-model="currentFilters.Company" :disabled="activePersona?.locked_filters?.includes(filter)" :placeholder="activeUser.company || 'All companies'" @change="onFilterChange"><template v-else><span class="sr-only">From date</span><input type="date" :value="currentFilters.fromDate || ''" @change="setDateRange"></template><b>⌄</b></label>
              <button type="button" class="dsa-filter-clear" @click="currentFilters = createInitialDashboardFilters(); applyPersonaDefaults(activePersona); onFilterChange()">Reset</button>
            </div>
            <div v-if="currentFilters.timespan === 'Custom range'" class="dsa-custom-range"><label>From <input v-model="currentFilters.fromDate" type="date" @change="onFilterChange"></label><label>To <input v-model="currentFilters.toDate" type="date" @change="onFilterChange"></label></div>
            <div class="dsa-filter-footer"><span>Showing {{ currentFilters.timespan.toLowerCase() }} · {{ currentFilters.interval.toLowerCase() }} view</span><button type="button" class="dsa-link-button" @click="saveView">＋ Save view</button></div>
          </section>

          <div v-if="drilldownMessage" class="dsa-inline-alert" role="status"><span>ⓘ</span>{{ drilldownMessage }}<button type="button" @click="drilldownMessage = ''">×</button></div>
          <div v-if="connectionError" class="dsa-inline-alert dsa-inline-alert--error" role="alert"><span>!</span><div><strong>Dashboard connection issue</strong><p>{{ connectionError }}</p><button type="button" class="dsa-link-button" @click="connectionHelp = !connectionHelp">{{ connectionHelp ? 'Hide CORS help' : 'CORS help' }}</button><p v-if="connectionHelp" class="dsa-cors-note">On the Frappe site, add <code>allow_cors: ["https://your-frontend-domain"]</code> in site_config.json, then restart Frappe.</p></div><button type="button" @click="loadDashboard">Retry</button></div>

          <div class="dsa-section-title"><div><span class="dsa-section-kicker">AT A GLANCE</span><h2>Performance overview</h2></div><span class="dsa-widget-count">{{ cardWidgets.length }} metrics</span></div>
          <section class="dsa-kpi-grid" aria-label="Number cards">
            <article v-for="(widget, index) in cardWidgets" :key="widget.key" class="dsa-kpi-card" :class="{ 'is-loading': widget.state === 'loading', 'is-error': widget.state === 'error' }" :tabindex="widget.state === 'ready' ? 0 : undefined" @click="widget.state === 'ready' && openCard(widget)" @keydown.enter="widget.state === 'ready' && openCard(widget)">
              <template v-if="widget.state === 'loading'"><span class="dsa-skeleton dsa-skeleton--label"></span><span class="dsa-skeleton dsa-skeleton--value"></span><span class="dsa-skeleton dsa-skeleton--small"></span></template>
              <template v-else-if="widget.state === 'error'"><span class="dsa-kpi-label">{{ widget.title }}</span><span class="dsa-widget-error">{{ widget.error }}</span><button type="button" class="dsa-link-button" @click="loadDashboard">Retry</button></template>
              <template v-else><div class="dsa-kpi-top"><span class="dsa-kpi-label">{{ widget.title }}</span><button type="button" class="dsa-kpi-arrow" :aria-label="`Open ${widget.title} records`" @click="openCard(widget)">↗</button></div><div class="dsa-kpi-value">{{ formatValue(widget.value, widget.format) }}</div><div class="dsa-kpi-bottom"><span class="dsa-kpi-change" :class="isPositiveChange(widget) ? 'is-good' : 'is-bad'"><span>{{ isPositiveChange(widget) ? '↗' : '↘' }}</span> {{ changeLabel(widget) }}</span><span>vs previous period</span></div><span class="dsa-kpi-accent" :class="`accent-${index % 4}`"></span></template>
            </article>
          </section>

          <div class="dsa-section-title dsa-charts-heading"><div><span class="dsa-section-kicker">TRENDS & DISTRIBUTION</span><h2>Explore your portfolio</h2></div><span class="dsa-widget-count">{{ chartWidgets.length }} charts</span></div>
          <section class="dsa-chart-grid" aria-label="Dashboard charts">
            <article v-for="(widget, chartIndex) in chartWidgets" :key="widget.key" class="dsa-chart-card" :class="widget.width === 'Full' ? 'is-full' : 'is-half'">
              <header class="dsa-chart-header"><div><span class="dsa-chart-index">{{ String(chartIndex + 1).padStart(2, '0') }}</span><h3>{{ widget.title }}</h3></div><div class="dsa-chart-tools"><span class="dsa-chart-type">{{ widget.type }}</span><button type="button" class="dsa-chart-menu" :aria-label="`View ${widget.title} data as a table`" @click="toggleChartTable(widget)">{{ widget.showTable ? 'Chart' : 'Table' }}</button></div></header>
              <div v-if="widget.state === 'loading'" class="dsa-chart-skeleton"><span class="dsa-skeleton"></span><span class="dsa-skeleton"></span><span class="dsa-skeleton"></span><span class="dsa-skeleton"></span></div>
              <div v-else-if="widget.state === 'error'" class="dsa-widget-state dsa-widget-state--error"><span>!</span><p>{{ widget.error }}</p><button type="button" class="dsa-link-button" @click="loadDashboard">Retry</button></div>
              <div v-else-if="widget.state === 'empty'" class="dsa-widget-state"><span>◌</span><strong>No data for {{ currentFilters.timespan }}.</strong><p>Try a longer timespan.</p></div>
              <div v-else-if="widget.showTable" class="dsa-data-table-wrap"><table class="dsa-data-table"><thead><tr><th>Category</th><th v-for="series in widget.datasets" :key="series.name">{{ series.name }}</th></tr></thead><tbody><tr v-for="(label, rowIndex) in widget.labels" :key="label"><th>{{ label }}</th><td v-for="(series, seriesIndex) in widget.datasets" :key="series.name"><button type="button" @click="openChartDrilldown(widget, label)">{{ formatValue(chartDataValue(widget, seriesIndex, rowIndex)) }}</button></td></tr></tbody></table></div>
              <div v-else class="dsa-chart-content">
                <svg v-if="isDonut(widget)" class="dsa-svg-chart dsa-donut-chart" viewBox="0 0 680 250" role="img" :aria-label="`${widget.title} chart`" tabindex="0">
                  <g class="dsa-donut" transform="translate(340 120)"><circle r="74" fill="none" stroke="var(--dash-line-soft)" stroke-width="24"/><circle v-for="(value, segmentIndex) in (widget.datasets[0]?.values || [])" :key="segmentIndex" r="74" fill="none" :stroke="chartColors[segmentIndex % chartColors.length]" stroke-width="24" :stroke-dasharray="`${donutLength(widget, value)} ${283 - donutLength(widget, value)}`" :stroke-dashoffset="donutOffset(widget, segmentIndex)" transform="rotate(-90)" @click="openChartDrilldown(widget, donutLabel(widget, segmentIndex))"><title>{{ donutLabel(widget, segmentIndex) }}: {{ value }}</title></circle><text y="-2" class="dsa-donut-total">{{ formatValue(chartTotal(widget)) }}</text><text y="22" class="dsa-donut-caption">TOTAL</text></g>
                  <g v-for="(value, segmentIndex) in (widget.datasets[0]?.values || [])" :key="`legend-${segmentIndex}`" class="dsa-donut-legend" :transform="`translate(${28 + (segmentIndex % 2) * 460},${214 + Math.floor(segmentIndex / 2) * 19})`"><circle r="4" :fill="chartColors[segmentIndex % chartColors.length]"/><text x="10" y="4">{{ donutLabel(widget, segmentIndex) }}</text><text x="160" y="4" class="dsa-legend-value">{{ formatValue(value) }}</text></g>
                </svg>
                <svg v-else class="dsa-svg-chart" viewBox="0 0 680 250" role="img" :aria-label="`${widget.title} chart`" tabindex="0">
                  <g v-for="tick in [0, 1, 2, 3]" :key="tick"><line x1="48" x2="664" :y1="198 - tick * 48" :y2="198 - tick * 48" class="dsa-gridline"/><text x="36" :y="202 - tick * 48" text-anchor="end" class="dsa-axis-text">{{ Math.round(chartMax(widget) * tick / 3) }}</text></g>
                  <template v-if="!isLine(widget)"><g v-for="(series, seriesIndex) in widget.datasets" :key="series.name"><g v-for="(value, pointIndex) in series.values" :key="`${series.name}-${pointIndex}`" class="dsa-bar-point" tabindex="0" @click="openChartDrilldown(widget, widget.labels[pointIndex])"><rect :x="barX(widget, pointIndex, seriesIndex)" :y="barY(widget, value)" :width="Math.min(30, 620 / Math.max(1, widget.labels.length) * 0.55 / Math.max(1, widget.datasets.length))" :height="barHeight(widget, value)" rx="5" :fill="chartColors[seriesIndex % chartColors.length]"/><title>{{ widget.labels[pointIndex] }} · {{ series.name }}: {{ value }}</title><text :x="barX(widget, pointIndex, seriesIndex) + 12" :y="barY(widget, value) - 7" text-anchor="middle" class="dsa-value-label">{{ value }}</text></g></g></template>
                  <template v-else><g v-for="(series, seriesIndex) in widget.datasets" :key="series.name"><polyline :points="linePoints(widget, series)" fill="none" :stroke="chartColors[seriesIndex % chartColors.length]" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><g v-for="(value, pointIndex) in series.values" :key="pointIndex" class="dsa-line-point" tabindex="0" @click="openChartDrilldown(widget, widget.labels[pointIndex])"><circle :cx="linePointX(widget, pointIndex)" :cy="linePointY(widget, value)" r="5" :fill="chartColors[seriesIndex % chartColors.length]"/><title>{{ widget.labels[pointIndex] }} · {{ series.name }}: {{ value }}</title></g><text v-if="series.values.length" :x="linePointX(widget, series.values.length - 1) - 4" :y="linePointY(widget, series.values.at(-1)) - 13" text-anchor="end" class="dsa-value-label">{{ series.values.at(-1) }}</text></g></template>
                  <g v-for="(label, labelIndex) in widget.labels" :key="label"><text :x="isLine(widget) ? linePointX(widget, labelIndex) : 54 + labelIndex * (620 / Math.max(1, widget.labels.length)) + (620 / Math.max(1, widget.labels.length)) / 2" y="226" text-anchor="middle" class="dsa-axis-text">{{ label }}</text></g>
                </svg>
                <div class="dsa-chart-legend"><span v-for="(series, seriesIndex) in widget.datasets" :key="series.name"><i :style="{ background: chartColors[seriesIndex % chartColors.length] }"></i>{{ series.name }}</span></div>
              </div>
              <footer class="dsa-chart-foot"><span>{{ currentFilters.interval }} · {{ currentFilters.timespan }}</span><button type="button" class="dsa-link-button" @click="openChartDrilldown(widget, widget.labels?.[0] || '')">View records <span>↗</span></button></footer>
            </article>
          </section>
          <footer class="dsa-page-footer"><span>© {{ currentYear }} FinConnect · Lending performance workspace</span><span>Data access follows your Frappe roles and permissions.</span></footer>
        </template>
      </main>
    </div>

    <div v-if="settingsOpen" class="dsa-modal-backdrop" @click.self="settingsOpen = false" @keydown.esc="settingsOpen = false">
      <section class="dsa-settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header class="dsa-settings-header"><div><span class="dsa-section-kicker">WORKSPACE</span><h2 id="settings-title">Connection settings</h2></div><button type="button" aria-label="Close settings" @click="settingsOpen = false">×</button></header>
        <div class="dsa-settings-content">
          <div class="dsa-settings-status"><span class="dsa-connection" :class="`is-${connectionStatus.toLowerCase().replaceAll(' ', '-')}`"><span></span>{{ connectionStatus }}</span><span>{{ syncedLabel }}</span></div>
          <label class="dsa-settings-field"><span>Frappe site URL <small>Leave blank when served from Frappe.</small></span><input v-model="siteUrl" type="url" placeholder="https://your-site.frappe.cloud"></label>
          <details class="dsa-api-key-details"><summary>Connect with API key <small>Optional for external hosting</small></summary><label class="dsa-settings-field"><span>API key</span><input v-model="apiKey" autocomplete="off" placeholder="Frappe API key"></label><label class="dsa-settings-field"><span>API secret <small>Used for this session only; never stored.</small></span><input v-model="apiSecret" type="password" autocomplete="new-password" placeholder="Frappe API secret"></label><label class="dsa-checkbox"><input v-model="rememberConnection" type="checkbox"><span>Remember site URL and API key</span></label></details>
          <label class="dsa-checkbox"><input v-model="sampleMode" type="checkbox" @change="setSampleMode(sampleMode)"><span>Use sample data on this device</span></label>
          <div class="dsa-settings-user"><h3>Signed-in user</h3><dl><dt>Site</dt><dd>{{ currentSiteLabel }}</dd><dt>User</dt><dd>{{ activeUser.id }}</dd><dt>Roles</dt><dd>{{ activeUser.roles.join(', ') || 'Not loaded' }}</dd><dt>Persona</dt><dd>{{ activePersona?.name || 'No dashboard access' }}</dd></dl></div>
          <p v-if="connectionError" class="dsa-settings-error">{{ connectionError }}</p>
          <p class="dsa-settings-tip">For external hosting, set <code>allow_cors: ["https://your-frontend-domain"]</code> in the Frappe site's site_config.json.</p>
        </div>
        <footer class="dsa-settings-footer"><button type="button" class="dsa-button dsa-button--quiet" @click="testConnection">Test connection</button><button type="button" class="dsa-button" @click="saveConnection">Save and connect</button><button type="button" class="dsa-link-button" @click="doLogout">Log out</button></footer>
      </section>
    </div>
  </div>
</template>

<script>
export default { name: 'DSADashboardsView' }
</script>

<style scoped>
.dsa-app{--dash-bg:#F4F5F7;--dash-panel:#fff;--dash-line:#E2E5EA;--dash-line-soft:#EEF0F3;--dash-input:#CDD1D9;--dash-text:#16181D;--dash-muted:#5B6170;--dash-blue:#1D4ED8;--dash-blue-hover:#1E40AF;--dash-tint:#EEF3FE;--dash-blue-text:#1E3A8A;--dash-green-bg:#DCFCE7;--dash-green:#166534;--dash-amber-bg:#FEF3C7;--dash-amber:#92400E;--dash-red-bg:#FEE2E2;--dash-red:#B91C1C;min-height:100vh;background:var(--dash-bg);color:var(--dash-text);font-family:Inter,system-ui,sans-serif;font-size:14px;line-height:1.5}.dsa-app[data-theme="dark"]{--dash-bg:#0F1115;--dash-panel:#171A21;--dash-line:#2A2F3A;--dash-line-soft:#242933;--dash-input:#343A46;--dash-text:#E8EAF0;--dash-muted:#A0A6B5;--dash-blue:#6E9BFF;--dash-blue-hover:#8AACFF;--dash-tint:#202A3E;--dash-blue-text:#C9D9FF;--dash-green-bg:#153421;--dash-green:#86EFAC;--dash-amber-bg:#382C11;--dash-amber:#FCD34D;--dash-red-bg:#3B1E22;--dash-red:#FDA4AF}.dsa-app[data-theme="system"]{color-scheme:light}@media(prefers-color-scheme:dark){.dsa-app[data-theme="system"]{--dash-bg:#0F1115;--dash-panel:#171A21;--dash-line:#2A2F3A;--dash-line-soft:#242933;--dash-input:#343A46;--dash-text:#E8EAF0;--dash-muted:#A0A6B5;--dash-blue:#6E9BFF;--dash-blue-hover:#8AACFF;--dash-tint:#202A3E;--dash-blue-text:#C9D9FF;--dash-green-bg:#153421;--dash-green:#86EFAC;--dash-amber-bg:#382C11;--dash-amber:#FCD34D;--dash-red-bg:#3B1E22;--dash-red:#FDA4AF;color-scheme:dark}}.dsa-app *{box-sizing:border-box}.dsa-app button,.dsa-app select,.dsa-app input{font:inherit}.dsa-app button,.dsa-app a,.dsa-app select,.dsa-app input,.dsa-app summary,.dsa-app svg[tabindex]{outline-offset:2px}.dsa-app :focus-visible{outline:2px solid var(--dash-blue);outline-offset:2px}.dsa-topbar{height:68px;background:var(--dash-panel);border-bottom:1px solid var(--dash-line);display:flex;align-items:center;justify-content:space-between;padding:0 max(28px,calc((100% - 1440px)/2));gap:20px;position:sticky;top:0;z-index:20}.dsa-brand,.dsa-top-actions{display:flex;align-items:center;gap:14px}.dsa-logo{width:34px;height:34px;border-radius:9px;background:var(--dash-blue);color:#fff;display:grid;place-items:center;font:600 20px 'Space Grotesk',sans-serif}.dsa-brand strong{font:600 15px 'Space Grotesk',sans-serif}.dsa-brand>i{height:22px;border-left:1px solid var(--dash-line);margin:0 3px}.dsa-brand>span:last-child{color:var(--dash-muted)}.dsa-top-actions{gap:12px}.dsa-connection{display:inline-flex;align-items:center;gap:7px;border-radius:999px;background:var(--dash-green-bg);color:var(--dash-green);font-size:12px;font-weight:600;padding:6px 10px;white-space:nowrap}.dsa-connection>span,.dsa-synced i{width:7px;height:7px;border-radius:50%;background:currentColor}.dsa-connection.is-connecting{background:var(--dash-amber-bg);color:var(--dash-amber)}.dsa-connection.is-offline{background:var(--dash-red-bg);color:var(--dash-red)}.dsa-connection.is-sample-data{background:var(--dash-tint);color:var(--dash-blue-text)}.dsa-persona-switch{height:40px;border:1px solid var(--dash-line);border-radius:8px;display:flex;align-items:center;position:relative;background:var(--dash-panel)}.dsa-persona-switch select{appearance:none;border:0;background:transparent;color:var(--dash-text);height:38px;padding:0 30px 0 12px;min-width:145px;cursor:pointer}.dsa-persona-switch b{position:absolute;right:11px;pointer-events:none;color:var(--dash-muted)}.dsa-icon-button,.dsa-user-button{border:1px solid var(--dash-line);background:var(--dash-panel);color:var(--dash-text);border-radius:8px;min-height:42px;cursor:pointer}.dsa-icon-button{width:42px;font-size:18px}.dsa-user-button{display:flex;align-items:center;gap:9px;padding:4px 9px}.dsa-user-button>b{color:var(--dash-muted)}.dsa-avatar{width:32px;height:32px;flex:none;background:#0B2352;color:#fff;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700}.dsa-user-name{display:flex;flex-direction:column;text-align:left;font-weight:600;font-size:12px;line-height:1.3}.dsa-user-name small{color:var(--dash-muted);font-size:11px;font-weight:400}.dsa-shell{max-width:1440px;margin:0 auto;display:grid;grid-template-columns:258px minmax(0,1fr);gap:28px;padding:28px 30px 44px}.dsa-rail{min-width:0;display:flex;flex-direction:column;gap:21px}.dsa-profile-card,.dsa-panel,.dsa-kpi-card,.dsa-chart-card,.dsa-access-panel{background:var(--dash-panel);border:1px solid var(--dash-line);border-radius:12px}.dsa-profile-card{padding:17px;display:flex;flex-direction:column;gap:4px}.dsa-profile-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}.dsa-avatar--large{width:42px;height:42px;font-size:13px}.dsa-profile-state{color:var(--dash-green);font-size:10px;font-weight:600;background:var(--dash-green-bg);border-radius:999px;padding:4px 8px}.dsa-profile-card>strong{font:600 14px 'Space Grotesk',sans-serif}.dsa-profile-card>span:not(.dsa-profile-state),.dsa-profile-card>small{font-size:12px;color:var(--dash-muted)}.dsa-rail-heading{display:flex;justify-content:space-between;align-items:center;padding:0 7px;color:var(--dash-muted);font-size:10px;font-weight:700;letter-spacing:.09em}.dsa-rail-heading button{border:0;background:transparent;color:var(--dash-blue);font-size:21px;line-height:1;cursor:pointer;min-width:30px;min-height:30px}.dsa-rail-heading--saved{margin-top:-7px}.dsa-search input{width:100%;height:40px;border:1px solid var(--dash-input);border-radius:8px;background:var(--dash-panel);color:var(--dash-text);padding:0 10px}.dsa-nav{display:flex;flex-direction:column;gap:5px;margin-top:-16px}.dsa-nav-item{min-height:42px;border:0;background:transparent;color:var(--dash-muted);border-radius:8px;padding:5px 9px;display:flex;align-items:center;gap:10px;text-align:left;cursor:pointer}.dsa-nav-item:hover{background:var(--dash-panel);color:var(--dash-text)}.dsa-nav-item.active{background:var(--dash-tint);color:var(--dash-blue-text);font-weight:600}.dsa-nav-mark{width:25px;height:25px;border-radius:7px;background:var(--dash-panel);border:1px solid var(--dash-line);display:grid;place-items:center;color:var(--dash-blue);font-size:12px;font-weight:600;flex:none}.dsa-nav-item.active .dsa-nav-mark{background:var(--dash-blue);border-color:var(--dash-blue);color:white}.dsa-nav-item>span:nth-child(2){font-size:12px;flex:1}.dsa-nav-item em{font-style:normal;color:var(--dash-blue);font-size:9px;font-weight:600}.dsa-empty-nav,.dsa-saved-empty{color:var(--dash-muted);font-size:12px;margin:0;padding:0 8px}.dsa-saved-list{display:flex;flex-direction:column;gap:3px;margin-top:-16px}.dsa-saved-row{display:flex;align-items:center}.dsa-saved-row>button:first-child{flex:1;text-align:left;padding:7px 9px;border:0;border-radius:6px;background:transparent;color:var(--dash-text);cursor:pointer}.dsa-remove-view{border:0;background:transparent;color:var(--dash-muted);width:28px;height:30px;cursor:pointer}.dsa-activity-rail{border-top:1px solid var(--dash-line);padding-top:14px}.dsa-live-dot{color:#16A34A}.dsa-activity-list{display:flex;flex-direction:column;gap:9px;margin-top:7px}.dsa-activity-list p{margin:0;display:flex;flex-direction:column;font-size:10px;overflow:hidden}.dsa-activity-list b{color:var(--dash-blue);font-weight:600}.dsa-activity-list span{color:var(--dash-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dsa-help-card{margin-top:auto;border:1px solid var(--dash-line);background:var(--dash-panel);color:var(--dash-text);border-radius:10px;min-height:66px;padding:10px;display:flex;align-items:center;gap:9px;text-align:left;cursor:pointer}.dsa-help-card>span{width:26px;height:26px;border:1px solid var(--dash-blue);color:var(--dash-blue);border-radius:50%;display:grid;place-items:center;font-weight:700}.dsa-help-card div{display:flex;flex-direction:column;flex:1}.dsa-help-card strong{font-size:11px}.dsa-help-card small{color:var(--dash-muted);font-size:10px}.dsa-help-card>b{color:var(--dash-blue)}.dsa-main{min-width:0}.dsa-page-heading{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin:1px 0 22px}.dsa-breadcrumb{color:var(--dash-muted);font-size:11px;margin-bottom:5px}.dsa-breadcrumb span{padding:0 5px;color:var(--dash-line)}.dsa-page-heading h1{font:600 30px/1.15 'Space Grotesk',sans-serif;margin:0 0 6px;letter-spacing:-.03em}.dsa-page-heading p{margin:0;color:var(--dash-muted);font-size:13px}.dsa-heading-meta{display:flex;align-items:center;gap:9px;white-space:nowrap}.dsa-synced{display:flex;align-items:center;gap:7px;color:var(--dash-muted);font-size:11px;margin-right:4px}.dsa-synced i{background:#16A34A}.dsa-button{height:42px;padding:0 14px;border:1px solid var(--dash-blue);border-radius:8px;background:var(--dash-blue);color:white;font-size:12px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;text-decoration:none}.dsa-button:hover{background:var(--dash-blue-hover);border-color:var(--dash-blue-hover)}.dsa-button:disabled{opacity:.6;cursor:wait}.dsa-button--quiet{background:var(--dash-panel);color:var(--dash-text);border-color:var(--dash-line)}.dsa-button--quiet:hover{background:var(--dash-tint);border-color:var(--dash-blue);color:var(--dash-blue-text)}.dsa-button--quiet>span{font-size:16px;color:var(--dash-blue)}.spinning{display:inline-block;animation:dsa-spin .8s linear infinite}@keyframes dsa-spin{to{transform:rotate(360deg)}}.dsa-filter-panel{padding:14px 17px 10px;margin-bottom:23px}.dsa-filter-title{display:flex;align-items:center;gap:8px;font-size:12px}.dsa-filter-icon{width:25px;height:25px;border-radius:7px;background:var(--dash-tint);color:var(--dash-blue);display:grid;place-items:center}.dsa-filter-title>button{margin-left:auto;border:0;background:transparent;color:var(--dash-muted);font-size:11px;cursor:pointer}.dsa-filter-controls{display:flex;align-items:flex-end;gap:10px;margin-top:11px;flex-wrap:wrap}.dsa-filter-field{position:relative;min-width:130px;flex:1;display:flex;flex-direction:column;gap:4px}.dsa-filter-field>span{font-size:10px;color:var(--dash-muted);font-weight:500}.dsa-filter-field select,.dsa-filter-field input{width:100%;height:40px;border:1px solid var(--dash-input);border-radius:7px;background:var(--dash-panel);color:var(--dash-text);padding:0 28px 0 10px;font-size:12px;appearance:none}.dsa-filter-field b{position:absolute;right:10px;bottom:11px;pointer-events:none;color:var(--dash-muted);font-size:12px}.dsa-filter-clear{height:40px;border:0;background:transparent;color:var(--dash-muted);padding:0 8px;cursor:pointer;font-size:11px}.dsa-filter-footer{border-top:1px solid var(--dash-line-soft);margin-top:11px;padding-top:8px;display:flex;justify-content:space-between;color:var(--dash-muted);font-size:10px}.dsa-link-button{border:0;background:transparent;color:var(--dash-blue);font-weight:600;font-size:11px;padding:3px 4px;cursor:pointer}.dsa-section-title{display:flex;align-items:flex-end;justify-content:space-between;margin:0 0 12px}.dsa-section-kicker{display:block;color:var(--dash-blue);font-size:9px;font-weight:700;letter-spacing:.12em;margin-bottom:2px}.dsa-section-title h2{margin:0;font:600 18px 'Space Grotesk',sans-serif}.dsa-widget-count{font-size:10px;color:var(--dash-muted)}.dsa-kpi-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.dsa-kpi-card{min-height:132px;padding:15px 16px 13px;position:relative;overflow:hidden;cursor:pointer;transition:transform .16s ease,border-color .16s ease}.dsa-kpi-card:hover{transform:translateY(-2px);border-color:var(--dash-blue)}.dsa-kpi-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}.dsa-kpi-label{color:var(--dash-muted);font-size:11px;line-height:1.35;max-width:85%}.dsa-kpi-arrow{border:0;background:transparent;color:var(--dash-muted);font-size:14px;cursor:pointer}.dsa-kpi-value{font:600 27px/1.2 'Space Grotesk',sans-serif;margin:14px 0 8px;letter-spacing:-.03em}.dsa-kpi-bottom{display:flex;align-items:center;gap:7px;color:var(--dash-muted);font-size:9px}.dsa-kpi-change{font-weight:700;border-radius:999px;padding:3px 6px}.dsa-kpi-change.is-good{background:var(--dash-green-bg);color:var(--dash-green)}.dsa-kpi-change.is-bad{background:var(--dash-red-bg);color:var(--dash-red)}.dsa-kpi-accent{position:absolute;right:0;bottom:0;top:0;width:3px;background:#1D4ED8;opacity:.75}.accent-1{background:#16A34A}.accent-2{background:#F59E0B}.accent-3{background:#93B4F5}.dsa-charts-heading{margin-top:28px}.dsa-chart-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.dsa-chart-card{min-width:0;padding:16px 17px 11px;overflow:hidden}.dsa-chart-card.is-full{grid-column:1/-1}.dsa-chart-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.dsa-chart-header>div:first-child{display:flex;align-items:center;gap:9px;min-width:0}.dsa-chart-index{font:600 10px 'Space Grotesk',sans-serif;color:var(--dash-blue);background:var(--dash-tint);width:25px;height:25px;display:grid;place-items:center;border-radius:7px;flex:none}.dsa-chart-header h3{font:600 13px 'Space Grotesk',sans-serif;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dsa-chart-tools{display:flex;align-items:center;gap:9px;flex:none}.dsa-chart-type{font-size:9px;border:1px solid var(--dash-line);color:var(--dash-muted);border-radius:999px;padding:3px 7px}.dsa-chart-menu{height:28px;border:1px solid var(--dash-line);border-radius:6px;background:var(--dash-panel);color:var(--dash-muted);font-size:10px;padding:0 7px;cursor:pointer}.dsa-chart-content{min-height:238px;position:relative}.dsa-svg-chart{width:100%;height:244px;overflow:visible;margin-top:4px}.dsa-gridline{stroke:var(--dash-line-soft);stroke-dasharray:3 5}.dsa-axis-text{fill:var(--dash-muted);font:10px Inter,sans-serif}.dsa-value-label{fill:var(--dash-text);font:600 9px Inter,sans-serif}.dsa-bar-point,.dsa-line-point{cursor:pointer}.dsa-bar-point rect{transition:opacity .15s}.dsa-bar-point:hover rect{opacity:.75}.dsa-donut{cursor:pointer}.dsa-donut-total{fill:var(--dash-text);font:600 24px 'Space Grotesk',sans-serif;text-anchor:middle}.dsa-donut-caption{fill:var(--dash-muted);font:700 8px Inter,sans-serif;letter-spacing:.1em;text-anchor:middle}.dsa-donut-legend{font:10px Inter,sans-serif;fill:var(--dash-muted)}.dsa-legend-value{fill:var(--dash-text);font-weight:600}.dsa-chart-legend{display:flex;justify-content:center;gap:17px;flex-wrap:wrap;margin:-4px 0 6px}.dsa-chart-legend span{font-size:9px;color:var(--dash-muted);display:inline-flex;align-items:center;gap:6px}.dsa-chart-legend i{width:7px;height:7px;border-radius:50%}.dsa-chart-foot{border-top:1px solid var(--dash-line-soft);padding-top:8px;display:flex;align-items:center;justify-content:space-between;color:var(--dash-muted);font-size:9px}.dsa-chart-foot .dsa-link-button{font-size:10px}.dsa-chart-skeleton{height:230px;display:flex;align-items:flex-end;gap:14px;padding:28px 22px}.dsa-chart-skeleton .dsa-skeleton{flex:1;height:36%;border-radius:6px 6px 2px 2px}.dsa-chart-skeleton .dsa-skeleton:nth-child(2){height:65%}.dsa-chart-skeleton .dsa-skeleton:nth-child(3){height:48%}.dsa-chart-skeleton .dsa-skeleton:nth-child(4){height:82%}.dsa-skeleton{display:block;background:linear-gradient(90deg,var(--dash-line-soft),var(--dash-bg),var(--dash-line-soft));background-size:220% 100%;animation:dsa-shimmer 1.2s infinite;border-radius:5px}@keyframes dsa-shimmer{to{background-position:-220% 0}}.dsa-kpi-card.is-loading{cursor:default}.dsa-skeleton--label{width:55%;height:12px}.dsa-skeleton--value{width:63%;height:31px;margin-top:18px}.dsa-skeleton--small{width:75%;height:10px;margin-top:12px}.dsa-widget-error{display:block;color:var(--dash-red);font-size:11px;margin:18px 0 4px}.dsa-widget-state{height:225px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:var(--dash-muted)}.dsa-widget-state>span{font-size:24px;color:var(--dash-blue)}.dsa-widget-state strong{font-size:12px;color:var(--dash-text)}.dsa-widget-state p{font-size:11px;margin:2px}.dsa-widget-state--error{color:var(--dash-red)}.dsa-data-table-wrap{overflow:auto;max-height:250px;margin:14px 0}.dsa-data-table{width:100%;border-collapse:collapse;font-size:11px}.dsa-data-table th,.dsa-data-table td{text-align:left;border-bottom:1px solid var(--dash-line-soft);padding:8px}.dsa-data-table th{color:var(--dash-muted);font-weight:500}.dsa-data-table button{border:0;background:transparent;color:var(--dash-blue);cursor:pointer}.dsa-inline-alert{display:flex;gap:10px;align-items:flex-start;background:var(--dash-tint);color:var(--dash-blue-text);border:1px solid var(--dash-line);border-radius:9px;padding:11px 13px;margin:-8px 0 18px;font-size:12px}.dsa-inline-alert>button{margin-left:auto;border:0;background:transparent;color:inherit;cursor:pointer}.dsa-inline-alert--error{background:var(--dash-red-bg);color:var(--dash-red);border-color:transparent}.dsa-inline-alert p{margin:3px 0}.dsa-cors-note code,.dsa-settings-tip code{font-size:11px;white-space:normal}.dsa-page-footer{margin-top:27px;display:flex;justify-content:space-between;gap:16px;color:var(--dash-muted);font-size:10px}.dsa-access-panel{padding:60px 30px;text-align:center;margin-top:42px}.dsa-access-panel h1,.dsa-no-access h1{font:600 26px 'Space Grotesk',sans-serif;margin:12px 0 4px}.dsa-access-panel p,.dsa-no-access p{color:var(--dash-muted);margin:0 0 19px}.dsa-access-icon,.dsa-no-access-icon{width:52px;height:52px;display:inline-grid;place-items:center;border-radius:50%;background:var(--dash-tint);color:var(--dash-blue);font-size:26px}.dsa-no-access{text-align:center;margin:12vh auto;max-width:520px}.dsa-no-access code{display:block;color:var(--dash-blue);margin:12px}.dsa-error-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px}.dsa-mobile-menu{display:none}.dsa-modal-backdrop{position:fixed;inset:0;z-index:50;background:#0F172A80;display:grid;place-items:center;padding:20px}.dsa-settings-modal{width:min(600px,100%);max-height:min(820px,95vh);overflow:auto;background:var(--dash-panel);border:1px solid var(--dash-line);border-radius:16px;box-shadow:0 24px 80px #0003;color:var(--dash-text)}.dsa-settings-header{position:sticky;top:0;background:var(--dash-panel);border-bottom:1px solid var(--dash-line);padding:20px 23px;display:flex;align-items:center;justify-content:space-between}.dsa-settings-header h2{font:600 21px 'Space Grotesk',sans-serif;margin:0}.dsa-settings-header>button{font-size:24px;color:var(--dash-muted);background:transparent;border:0;cursor:pointer}.dsa-settings-content{padding:18px 23px;display:flex;flex-direction:column;gap:15px}.dsa-settings-status{display:flex;align-items:center;justify-content:space-between;color:var(--dash-muted);font-size:11px}.dsa-settings-field{display:flex;flex-direction:column;gap:6px;font-size:12px;font-weight:600}.dsa-settings-field small,.dsa-api-key-details summary small{display:block;font-weight:400;color:var(--dash-muted);font-size:10px}.dsa-settings-field input{height:44px;border:1px solid var(--dash-input);border-radius:8px;background:var(--dash-panel);color:var(--dash-text);padding:0 11px}.dsa-api-key-details{border:1px solid var(--dash-line);border-radius:9px;padding:10px}.dsa-api-key-details summary{font-weight:600;font-size:12px;cursor:pointer}.dsa-api-key-details .dsa-settings-field{margin-top:12px}.dsa-checkbox{display:flex;align-items:center;gap:9px;color:var(--dash-muted);font-size:12px}.dsa-checkbox input{width:17px;height:17px;accent-color:var(--dash-blue)}.dsa-settings-user{border-top:1px solid var(--dash-line);padding-top:12px}.dsa-settings-user h3{font:600 14px 'Space Grotesk',sans-serif;margin:0 0 7px}.dsa-settings-user dl{display:grid;grid-template-columns:100px 1fr;gap:6px;margin:0;font-size:11px}.dsa-settings-user dt{color:var(--dash-muted)}.dsa-settings-user dd{margin:0;overflow-wrap:anywhere}.dsa-settings-error{color:var(--dash-red);font-size:11px}.dsa-settings-tip{background:var(--dash-tint);border-radius:8px;padding:10px;color:var(--dash-blue-text);font-size:11px}.dsa-settings-footer{position:sticky;bottom:0;background:var(--dash-panel);border-top:1px solid var(--dash-line);padding:14px 20px;display:flex;align-items:center;justify-content:flex-end;gap:9px}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.dsa-custom-range{display:flex;gap:12px;margin-top:10px}.dsa-custom-range label{display:flex;align-items:center;gap:8px;color:var(--dash-muted);font-size:12px}.dsa-custom-range input{height:44px;border:1px solid var(--dash-input);border-radius:7px;background:var(--dash-panel);color:var(--dash-text);padding:0 9px}
.dsa-app .dsa-profile-state,.dsa-app .dsa-user-name small,.dsa-app .dsa-rail-heading,.dsa-app .dsa-empty-nav,.dsa-app .dsa-saved-empty,.dsa-app .dsa-activity-list p,.dsa-app .dsa-help-card strong,.dsa-app .dsa-help-card small,.dsa-app .dsa-breadcrumb,.dsa-app .dsa-synced,.dsa-app .dsa-filter-title,.dsa-app .dsa-filter-field>span,.dsa-app .dsa-filter-field select,.dsa-app .dsa-filter-field input,.dsa-app .dsa-filter-clear,.dsa-app .dsa-filter-footer,.dsa-app .dsa-link-button,.dsa-app .dsa-section-kicker,.dsa-app .dsa-widget-count,.dsa-app .dsa-kpi-label,.dsa-app .dsa-kpi-bottom,.dsa-app .dsa-chart-index,.dsa-app .dsa-chart-type,.dsa-app .dsa-chart-menu,.dsa-app .dsa-axis-text,.dsa-app .dsa-value-label,.dsa-app .dsa-donut-caption,.dsa-app .dsa-donut-legend,.dsa-app .dsa-chart-legend span,.dsa-app .dsa-chart-foot,.dsa-app .dsa-widget-error,.dsa-app .dsa-data-table,.dsa-app .dsa-page-footer,.dsa-app .dsa-settings-status,.dsa-app .dsa-settings-field small,.dsa-app .dsa-api-key-details summary small,.dsa-app .dsa-settings-user dl,.dsa-app .dsa-settings-error,.dsa-app .dsa-settings-tip{font-size:12px}.dsa-app button,.dsa-app input,.dsa-app select{min-height:44px}.dsa-app .dsa-avatar{font-size:12px}.dsa-app .dsa-chart-menu{height:44px}
@media(max-width:1100px){.dsa-shell{grid-template-columns:230px minmax(0,1fr);gap:18px;padding:22px 20px}.dsa-topbar{padding:0 20px}.dsa-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dsa-page-heading{align-items:flex-start;flex-direction:column}.dsa-heading-meta{width:100%;justify-content:flex-end}.dsa-synced{margin-right:auto}}
@media(max-width:860px){.dsa-shell{grid-template-columns:1fr;padding:18px 22px 34px}.dsa-rail{display:none}.dsa-rail.is-open{display:flex;order:0}.dsa-main{order:1}.dsa-mobile-menu{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 11px;margin-bottom:13px;border:1px solid var(--dash-line);background:var(--dash-panel);color:var(--dash-text);border-radius:8px;cursor:pointer}.dsa-mobile-menu span{font-size:12px}.dsa-profile-card{display:none}.dsa-rail.is-open .dsa-profile-card{display:flex}.dsa-nav{margin-top:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.dsa-page-heading{margin-top:0}.dsa-activity-rail{display:none}}
@media(max-width:600px){.dsa-topbar{height:60px;padding:0 12px;gap:8px}.dsa-brand{gap:8px}.dsa-brand strong{font-size:13px}.dsa-brand>span:last-child,.dsa-brand>i{display:none}.dsa-top-actions{gap:6px}.dsa-connection{font-size:0;padding:8px}.dsa-connection>span{width:8px;height:8px}.dsa-persona-switch select{min-width:40px;width:42px;font-size:0;padding-left:6px}.dsa-persona-switch b{font-size:11px}.dsa-user-name,.dsa-user-button>b{display:none}.dsa-user-button{padding:4px}.dsa-shell{padding:14px 14px 28px;gap:14px}.dsa-page-heading h1{font-size:25px}.dsa-page-heading p{font-size:12px}.dsa-heading-meta{gap:6px;flex-wrap:wrap;justify-content:flex-start}.dsa-synced{width:100%;font-size:10px}.dsa-button{height:42px;padding:0 10px;font-size:11px}.dsa-open-frappe{margin-left:auto}.dsa-filter-panel{padding:13px;margin-bottom:20px}.dsa-filter-controls{gap:8px}.dsa-filter-field{min-width:calc(50% - 8px)}.dsa-filter-field select,.dsa-filter-field input{font-size:11px}.dsa-filter-clear{flex:1;text-align:right}.dsa-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.dsa-kpi-card{padding:12px 11px;min-height:119px}.dsa-kpi-label{font-size:10px}.dsa-kpi-value{font-size:21px;margin:14px 0 8px}.dsa-kpi-bottom{font-size:8px;gap:4px;flex-wrap:wrap}.dsa-chart-grid{grid-template-columns:minmax(0,1fr);gap:10px}.dsa-chart-card.is-full{grid-column:auto}.dsa-chart-card{padding:13px 11px 10px}.dsa-chart-header h3{font-size:12px}.dsa-chart-tools{gap:5px}.dsa-chart-type{display:none}.dsa-svg-chart{height:218px}.dsa-chart-content{min-height:215px}.dsa-donut-legend{font-size:9px}.dsa-page-footer{flex-direction:column;gap:5px}.dsa-settings-footer{flex-wrap:wrap;justify-content:flex-start}.dsa-settings-footer .dsa-link-button{margin-left:auto}.dsa-settings-header,.dsa-settings-content{padding-left:16px;padding-right:16px}}
@media(max-width:360px){.dsa-shell{padding-left:10px;padding-right:10px}.dsa-kpi-grid{gap:6px}.dsa-kpi-card{padding:10px 8px}.dsa-kpi-value{font-size:18px}.dsa-kpi-label{font-size:9px}.dsa-chart-header h3{max-width:145px}.dsa-filter-field{min-width:calc(50% - 6px)}}
.dsa-brand .dsa-brand-caption{display:block;color:var(--dash-blue-text);font:700 12px 'Space Grotesk',sans-serif;letter-spacing:.12em;white-space:nowrap}.dsa-brand-divider{height:26px;border-left:1px solid var(--dash-line);margin:0 2px}.dsa-topbar{box-shadow:0 2px 8px #10182808}.dsa-kpi-card,.dsa-chart-card,.dsa-profile-card,.dsa-filter-panel{box-shadow:0 2px 8px #10182805}.dsa-kpi-card{border-radius:14px}.dsa-chart-card{border-radius:14px}.dsa-profile-card{border-radius:14px}.dsa-chart-menu{min-width:58px}.dsa-kpi-card:focus-visible{outline:2px solid var(--dash-blue);outline-offset:2px}.dsa-filter-panel{border-radius:14px}
@media(max-width:600px){.dsa-brand .dsa-brand-caption{display:block;font-size:12px;letter-spacing:.06em}.dsa-brand-divider{display:none}}
</style>
