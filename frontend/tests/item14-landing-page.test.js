import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { createServer } from 'vite'

import { SUPPORT_EMAIL } from '../src/config/contact.js'
import { REVIEWS } from '../src/config/landingReviews.js'
import { LENDER_GROUPS } from '../src/config/lenders.js'
import { LOAN_OPTIONS } from '../src/config/loanCatalog.js'
import { createCustomerAuthGuard } from '../src/router/guards.js'
import { ENQUIRY_TRACKER_STAGES } from '../src/services/enquiryStages.js'
import {
  ESTIMATE_LIMITS,
  buildEnquiryQuery,
  calculateEmi,
  estimateEligibility,
  formatApproxAmount,
  parseEstimateInput,
} from '../src/services/loanEstimate.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let vite

before(async () => {
  vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
})
after(() => vite.close())

/* ---------- Sums ---------- */

test('calculateEmi matches the standard reducing-balance formula', () => {
  const result = calculateEmi({ amount: 2500000, rate: 8.75, years: 20 })
  assert.equal(Math.round(result.monthly), 22093)
  assert.equal(result.months, 240)
  assert.equal(Math.round(result.interest), Math.round(result.monthly * 240 - 2500000))
})

test('calculateEmi divides evenly when there is no interest', () => {
  assert.equal(calculateEmi({ amount: 1200000, rate: 0, years: 10 }).monthly, 10000)
})

test('estimateEligibility lends what half the income, less current EMIs, can repay', () => {
  const result = estimateEligibility({ income: 100000, existingEmi: 10000, rate: 8.75, years: 20 })
  assert.equal(result.emiRoom, 40000)
  assert.equal(result.amount, 4520000)

  // The EMI on that amount fits in the room, and one more step would not.
  assert.ok(calculateEmi({ amount: result.amount, rate: 8.75, years: 20 }).monthly <= 40000)
  assert.ok(calculateEmi({ amount: result.amount + 10000, rate: 8.75, years: 20 }).monthly > 40000)
})

test('estimateEligibility is zero when current EMIs already use half the income', () => {
  for (const existingEmi of [50000, 80000]) {
    assert.deepEqual(estimateEligibility({ income: 100000, existingEmi, rate: 8.75, years: 20 }), { emiRoom: 0, amount: 0 })
  }
})

test('formatApproxAmount shortens to lakh and crore', () => {
  assert.equal(formatApproxAmount(4520000), '₹45.2 lakh')
  assert.equal(formatApproxAmount(27150000), '₹2.72 crore')
  assert.equal(formatApproxAmount(9996000), '₹1 crore')
  assert.equal(formatApproxAmount(90000), '₹90,000')
  assert.equal(formatApproxAmount(0), '₹0')
})

test('parseEstimateInput reads Indian digit grouping and stays inside the limits', () => {
  assert.equal(parseEstimateInput('₹1,25,000', ESTIMATE_LIMITS.income, 0), 125000)
  assert.equal(parseEstimateInput('8.75', ESTIMATE_LIMITS.rate, 9), 8.75)
  assert.equal(parseEstimateInput('99', ESTIMATE_LIMITS.years, 20), 30)
  assert.equal(parseEstimateInput('0', ESTIMATE_LIMITS.years, 20), 1)
  assert.equal(parseEstimateInput('12.6', ESTIMATE_LIMITS.years, 20), 13)
  assert.equal(parseEstimateInput('abc', ESTIMATE_LIMITS.years, 20), 20)
})

test('buildEnquiryQuery sends only values the enquiry form can use', () => {
  assert.deepEqual(buildEnquiryQuery({ amount: 4520000, years: 20 }), { amount: '4520000', years: '20' })
  assert.deepEqual(buildEnquiryQuery({ amount: 0, years: 20 }), { years: '20' })
})

/* ---------- Page ---------- */

const blank = { template: '<div />' }

async function renderLanding() {
  const { default: LandingView } = await vite.ssrLoadModule('/src/views/LandingView.vue')
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: blank },
      { path: '/enquiries/new', name: 'NewEnquiry', component: blank },
      { path: '/:rest(.*)*', component: blank },
    ],
  })
  await router.push('/')
  const app = createSSRApp(LandingView).use(router)
  const warnings = []
  app.config.warnHandler = message => warnings.push(message)
  const html = await renderToString(app)
  assert.deepEqual(warnings, [])
  return html
}

test('the landing page offers sign-in, sign-up, the calculator and every loan type', async () => {
  const html = await renderLanding()
  assert.match(html, /href="\/login"/)
  assert.match(html, /href="\/register"/)
  assert.match(html, /How much can I borrow\?/)
  assert.match(html, /What will my EMI be\?/)
  assert.match(html, /₹45\.2 lakh/)
  assert.match(html, /href="\/enquiries\/new\?amount=4520000&amp;years=20"/)

  assert.equal(LOAN_OPTIONS.length, 7)
  assert.match(html, /Seven loans, one enquiry form/)
  for (const { label } of LOAN_OPTIONS) {
    // vue-router leaves "/" as it is in a query string.
    const query = String(new URLSearchParams({ loan_type: label })).replaceAll('%2F', '/')
    assert.ok(html.includes(`/enquiries/new?${query}"`), `Expected a link for ${label}`)
  }
})

test('the opening shows the house picture and both first steps', async () => {
  const html = await renderLanding()
  const hero = html.slice(html.indexOf('id="hero-title"'), html.indexOf('id="loans"'))
  assert.match(hero, /hero-house\.webp/)
  assert.match(hero, /href="\/enquiries\/new"[^>]*>Start an enquiry/)
  assert.match(hero, /Check my eligibility/)
  for (const file of ['hero-house.webp', 'hero-house-1000.webp']) {
    const { size } = await stat(path.join(root, 'src/assets/landing', file))
    assert.ok(size < 150000, `${file} is ${size} bytes`)
  }
})

test('the sections come in the order a new visitor needs them', async () => {
  const html = await renderLanding()
  const ids = ['hero-title', 'loans', 'calculator', 'how', 'tracking', 'lenders', 'reviews', 'questions']
  const positions = ids.map(id => html.indexOf(`id="${id}"`))
  assert.ok(positions.every(position => position >= 0), 'Expected every section')
  assert.doesNotMatch(html, /id="documents"|Documents you need/)
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
})

test('how it works shows four steps in order, one tick on the clipboard for each', async () => {
  const html = await renderLanding()
  const how = html.slice(html.indexOf('id="how"'), html.indexOf('id="tracking"'))
  const titles = [...how.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map(match => match[1]).slice(0, 4)
  assert.deepEqual(titles, ['1. Send your enquiry', '2. Verify documents', '3. Check eligibility', '4. Get approval'])
  assert.equal([...how.matchAll(/class="ls-tick"/g)].length, 4)
  assert.match(how, /href="\/enquiries\/new"[^>]*>Start an enquiry/)
})

test('every loan card has a looping scene that respects reduced motion', async () => {
  const html = await renderLanding()
  const scenes = [...html.matchAll(/class="scene"[^>]*>([\s\S]*?)<\/svg>/g)].map(match => match[1])
  assert.equal(scenes.length, LOAN_OPTIONS.length)
  assert.equal(new Set(scenes).size, LOAN_OPTIONS.length, 'Expected a different scene on each card')
  assert.ok(scenes.every(scene => scene.includes('animation:')))
  assert.doesNotMatch(html, /Pause animations/)
  assert.match(html, /prefers-reduced-motion/)
})

test('the tracking preview uses the real stages and their next-step text', async () => {
  const html = await renderLanding()
  const section = html.slice(html.indexOf('id="tracking"'), html.indexOf('id="lenders"'))
  for (const stage of ENQUIRY_TRACKER_STAGES) assert.ok(section.includes(stage.label), `Expected ${stage.label}`)
  assert.match(section, /The lender is assessing your application\./)
})

test('each lender is listed once, by a small logo with its name as alt text, or by name', async () => {
  const lenders = LENDER_GROUPS.flatMap(group => group.lenders)
  assert.equal(new Set(lenders.map(lender => lender.name)).size, lenders.length)
  const html = await renderLanding()

  for (const { name, logo } of lenders) {
    if (!logo) {
      assert.ok(html.includes(name), `Expected ${name}`)
      continue
    }
    const tag = html.match(new RegExp(`<img[^>]*alt="${name}"[^>]*>`))?.[0] ?? ''
    assert.ok(tag.includes(`${logo}.webp`), `Expected the ${name} logo`)
    const { size } = await stat(path.join(root, 'src/assets/lenders', `${logo}.webp`))
    assert.ok(size < 15000, `${logo}.webp is ${size} bytes`)
  }
})

test('reviews scroll as a loop, and sample ones say they are samples', async () => {
  assert.ok(REVIEWS.length >= 4)
  const html = await renderLanding()
  const section = html.slice(html.indexOf('id="reviews"'), html.indexOf('id="questions"'))
  assert.doesNotMatch(section, /Pause reviews/)

  // The second copy only fills the loop, so it is hidden from screen readers.
  assert.equal(section.match(/<ul/g).length, 2)
  assert.equal(section.match(/<ul[^>]*aria-hidden="true"/g).length, 1)

  assert.doesNotMatch(section, /Sample customer/)

  const samples = REVIEWS.filter(review => review.isSample).length
  assert.equal((section.match(/Sample review/g) ?? []).length, samples * 2)

  for (const { date } of REVIEWS) {
    assert.match(date, /^\d{1,2} [A-Z][a-z]+$/)
    assert.ok(section.includes(`>${date}<`), `Expected ${date}`)
  }
})

test('the footer has the support email, every loan type and the policy pages', async () => {
  const html = await renderLanding()
  const footer = html.slice(html.indexOf('<footer'))
  assert.ok(footer.includes(`href="mailto:${SUPPORT_EMAIL}"`))
  for (const page of ['/terms', '/privacy', '/help', '/login', '/register']) assert.ok(footer.includes(`href="${page}"`), page)
  assert.equal(footer.match(/\/enquiries\/new\?loan_type=/g).length, LOAN_OPTIONS.length)
})

/* ---------- Route ---------- */

test('/ is the landing page, and signed-in customers go on to their dashboard', async () => {
  const source = await readFile(path.join(root, 'src/router/index.js'), 'utf8')
  assert.match(source, /path: '\/',\s+name: 'Landing',\s+meta: \{ guestOnly: true \}/)

  const guard = customer => createCustomerAuthGuard({
    fetchCurrentCustomer: async () => ({ success: Boolean(customer), customer }),
    clearSessionCache: () => {},
  })
  const to = { path: '/', fullPath: '/', meta: { guestOnly: true }, query: {} }
  assert.equal(await guard(null)(to), true)
  assert.equal(await guard({ id: 'demo' })(to), '/dashboard')
})
