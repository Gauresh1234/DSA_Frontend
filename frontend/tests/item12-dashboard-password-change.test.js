import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { createServer } from 'vite'

import { createMockAdapter } from '../src/services/adapters/mockAdapter.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const email = 'demo@example.com'

const blank = { render: () => null }
const makeRouter = () => createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: blank },
    { path: '/login', name: 'Login', component: blank },
    { path: '/dashboard', name: 'CustomerDashboard', component: blank },
    { path: '/forgot-password', name: 'ForgotPassword', component: blank },
  ],
})

/* Renders the real reset page, loaded by Vite so it shares the handoff module. */
async function withResetPage(run) {
  const vite = await createServer({
    root,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  })

  try {
    const handoff = await vite.ssrLoadModule('/src/services/passwordResetHandoff.js')
    const { default: ForgotPasswordView } = await vite.ssrLoadModule('/src/views/ForgotPasswordView.vue')
    const render = () => renderToString(createSSRApp(ForgotPasswordView).use(makeRouter()))
    await run({ ...handoff, render })
  } finally {
    await vite.close()
  }
}

test('changing the password from the profile page opens the page where the code is entered', async () => {
  await withResetPage(async ({ startSignedInPasswordReset, render }) => {
    const adapter = createMockAdapter({ initialSignedInEmail: email })
    const router = makeRouter()

    await startSignedInPasswordReset({ email, requestReset: adapter.requestPasswordReset, router })
    assert.equal(router.currentRoute.value.name, 'ForgotPassword')

    const page = await render()
    assert.match(page, /Enter the code we emailed you/)
    assert.match(page, new RegExp(email))
    assert.match(page, /a verification code has been sent/)
    assert.match(page, /Send a new code in 60s/)
    assert.match(page, /Back to my dashboard/)

    const laterVisit = await render()
    assert.match(laterVisit, /Reset your password/)
    assert.doesNotMatch(laterVisit, /Back to my dashboard/)
  })
})

test('a refused code request stays on the profile page', async () => {
  await withResetPage(async ({ startSignedInPasswordReset, render }) => {
    const router = makeRouter()

    const response = await startSignedInPasswordReset({
      email,
      requestReset: async () => ({ success: false, message: 'Try later.' }),
      router,
    })

    assert.equal(response.message, 'Try later.')
    assert.notEqual(router.currentRoute.value.name, 'ForgotPassword')
    assert.match(await render(), /Reset your password/)
  })
})
