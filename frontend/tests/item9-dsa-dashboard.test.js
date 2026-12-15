import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

import {
  FRAPPE_DOCTYPES,
  FRAPPE_FIELDS,
  FRAPPE_PERSONAS,
  FRAPPE_ROLES,
  personaForRoles,
} from '../src/config/frappeSchema.js'
import { buildDemoDashboard, dashboards } from '../src/data/dsaDashboards.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dsaViewPath = path.resolve(__dirname, '../src/views/DSADashboardsView.vue')

test('dsaDashboards live definitions stay zeroed while buildDemoDashboard populates realistic numbers and charts', () => {
  for (const dashboard of dashboards) {
    assert.ok(dashboard.cards.length > 0, `${dashboard.name} should have cards`)
    for (const card of dashboard.cards) {
      assert.equal(card.value, 0, `Live metadata card ${card.title} must keep value 0`)
      assert.equal(card.change, 0, `Live metadata card ${card.title} must keep change 0`)
      assert.equal('sampleValue' in card, false, `Live metadata card ${card.title} must not expose sampleValue`)
    }

    const demo = buildDemoDashboard(dashboard)
    assert.ok(demo.cards.some(item => item.value > 0), `${dashboard.name} sample cards should have non-zero values`)
    assert.ok(demo.charts.length > 0, `${dashboard.name} should have charts`)
    for (const chart of demo.charts) {
      assert.ok(Array.isArray(chart.labels) && chart.labels.length > 0, `Sample chart ${chart.title} needs labels`)
      assert.ok(Array.isArray(chart.datasets) && chart.datasets.length > 0, `Sample chart ${chart.title} needs datasets`)
      for (const series of chart.datasets) {
        assert.equal(series.values.length, chart.labels.length, `Series ${series.name} on ${chart.title} must match labels`)
        assert.ok(series.values.some(v => v > 0), `Series ${series.name} on ${chart.title} must have positive sample values`)
      }
    }
  }
})

test('DSADashboardsView persists sample-mode preference, distinguishes unreachable server with Retry, and labels sample mode', async () => {
  const source = await fs.readFile(dsaViewPath, 'utf8')

  assert.match(source, /safeRead\('dsa-dashboard-sample-mode',\s*null\)/)
  assert.match(source, /safeWrite\('dsa-dashboard-sample-mode',\s*enabled\)/)
  assert.match(source, /function\s+clearSampleState\(\)/)
  assert.match(source, /setSampleMode[\s\S]*?clearSampleState\(\)/)

  const { descriptor } = parse(source)
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: dsaViewPath,
    id: 'dsa-dashboards-test',
  })
  assert.equal(compiled.errors.length, 0)

  const vueModule = await import('vue')
  const renderFn = new Function(
    'require',
    `${compiled.code.replace(/import \{([^}]+)\} from ["']vue["'];?/g, (_, names) => `const {${names.replace(/\s+as\s+/g, ': ')}} = require("vue");`).replace(/export function render/, 'return function render')}`
  )((id) => {
    if (id === 'vue') return vueModule
    throw new Error(`Unexpected import ${id}`)
  })

  const FinConnectLogoStub = defineComponent({ template: '<span />' })

  async function renderState(state) {
    const Comp = defineComponent({
      components: { FinConnectLogo: FinConnectLogoStub },
      data: () => state,
      methods: {
        formatValue: v => String(v),
        isPositiveChange: () => true,
        changeLabel: w => `${w.change}%`,
        isDonut: w => ['Donut', 'Pie', 'Percentage'].includes(w.type),
        isLine: w => w.type === 'Line',
        chartMax: () => 100,
        barX: () => 60,
        barY: () => 100,
        barHeight: () => 98,
        linePoints: () => '54,100 100,80',
        linePointX: () => 54,
        linePointY: () => 100,
        chartTotal: () => 100,
        donutLength: () => 50,
        donutOffset: () => 0,
        donutLabel: (w, i) => w.labels[i] || '',
        chartDataValue: (w, s, i) => w.datasets?.[s]?.values?.[i] || 0,
        bootstrapLive: () => {},
        loadDashboard: () => {},
        setSampleMode: () => {},
        switchPersona: () => {},
        toggleTheme: () => {},
        selectDashboard: () => {},
        saveView: () => {},
        applySavedView: () => {},
        removeSavedView: () => {},
        homeDashboard: () => {},
        onFilterChange: () => {},
        applyPersonaDefaults: () => {},
        setDateRange: () => {},
        openFrappeDashboard: () => {},
        openCard: () => {},
        openChartDrilldown: () => {},
        toggleChartTable: () => {},
        testConnection: () => {},
        saveConnection: () => {},
        doLogout: () => {},
      },
      render: renderFn,
    })
    return renderToString(createSSRApp(Comp))
  }

  const baseState = {
    theme: 'light',
    connectionStatus: 'Offline',
    connectionError: '',
    connectionHelp: false,
    availablePersonas: [],
    activePersona: null,
    activeUser: { id: '', name: '', roles: [] },
    siteUrl: 'http://localhost:8000',
    apiKey: '',
    apiSecret: '',
    rememberConnection: false,
    settingsOpen: false,
    mobileNavOpen: false,
    sampleMode: false,
    dashboardSearch: '',
    shownDashboards: [],
    currentDashboardName: '',
    unauthorizedDashboard: '',
    savedViews: [],
    activeSavedView: '',
    isSystemManager: false,
    activityLog: [],
    activeDashboard: null,
    syncedLabel: 'Not synced yet',
    loading: false,
    dashboardFilterNames: ['Timespan'],
    optionMap: { Timespan: ['Last Quarter'] },
    currentFilters: { timespan: 'Last Quarter', interval: 'Monthly' },
    drilldownMessage: '',
    cardWidgets: [],
    chartWidgets: [],
    currentYear: 2026,
    chartColors: ['#1D4ED8'],
    currentSiteLabel: 'http://localhost:8000',
  }

  const unreachableHtml = await renderState({
    ...baseState,
    connectionStatus: 'Offline',
    connectionError: 'Could not reach Frappe. Check the site URL and CORS settings.',
    activePersona: null,
    sampleMode: false,
  })
  assert.match(unreachableHtml, /Could not reach the analytics server/)
  assert.match(unreachableHtml, />Retry</)
  assert.doesNotMatch(unreachableHtml, /Your account has no dashboard access yet\./)

  const noAccessHtml = await renderState({
    ...baseState,
    connectionStatus: 'Connected',
    connectionError: '',
    activeUser: { id: 'user@example.com', name: 'Test User', roles: ['Sales User', 'Accounts User'] },
    activePersona: null,
    sampleMode: false,
  })
  assert.match(noAccessHtml, /Your account has no dashboard access yet\./)
  assert.match(noAccessHtml, /Your roles:\s*Sales User, Accounts User\.\s*Ask your admin to assign a dashboard role\./)

  const demo = buildDemoDashboard(dashboards[0])
  const sampleHtml = await renderState({
    ...baseState,
    sampleMode: true,
    connectionStatus: 'Sample data',
    activePersona: { name: 'System admin', role: 'System Manager', home: 'Business Overview' },
    activeDashboard: demo,
    currentDashboardName: demo.name,
    cardWidgets: demo.cards.map((c, idx) => ({ ...c, key: `c-${idx}`, state: 'ready' })),
    chartWidgets: demo.charts.map((c, idx) => ({ ...c, key: `g-${idx}`, state: 'ready' })),
  })
  assert.match(sampleHtml, /Sample data/)
  assert.match(sampleHtml, /1248/)
})

test('frappeSchema centralizes roles, DocTypes, fields, and personas with preserved values', async () => {
  assert.equal(FRAPPE_ROLES.systemManager, 'System Manager')
  assert.equal(FRAPPE_ROLES.advisor, 'DSA Advisor')
  assert.equal(FRAPPE_DOCTYPES.loanEnquiry, 'Loan Enquiry')
  assert.equal(FRAPPE_DOCTYPES.commissionInvoice, 'Commission Invoice')
  assert.equal(FRAPPE_DOCTYPES.dashboard, 'Dashboard')
  assert.equal(FRAPPE_FIELDS.activePersonaDefaultKey, 'dsa_active_persona')
  assert.equal(FRAPPE_PERSONAS.length, 9)
  assert.deepEqual(personaForRoles(['Sales User']), [])
  assert.equal(personaForRoles(['System Manager'])[0].name, 'System admin')

  const [dashDataSrc, frappeApiSrc] = await Promise.all([
    fs.readFile(path.resolve(__dirname, '../src/data/dsaDashboards.js'), 'utf8'),
    fs.readFile(path.resolve(__dirname, '../src/services/frappeDashboardApi.js'), 'utf8'),
  ])
  assert.match(dashDataSrc, /frappeSchema/)
  assert.match(frappeApiSrc, /frappeSchema/)
})
