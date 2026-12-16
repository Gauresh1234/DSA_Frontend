import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

import { CONSENT_VERSION, PORTAL_CONSENT } from '../src/config/consent.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')

function compileSfcTemplate(source, filename, id) {
  const { descriptor } = parse(source)
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename,
    id,
  })
  assert.equal(compiled.errors.length, 0)
  return compiled.code
}

test('PORTAL_CONSENT uses placeholder version 2026-12', () => {
  assert.equal(CONSENT_VERSION, '2026-12')
  assert.equal(PORTAL_CONSENT.version, '2026-12')
  assert.equal(PORTAL_CONSENT.isPlaceholder, true)
  assert.ok(PORTAL_CONSENT.signUpText.length > 10)
})

test('RegisterView is a single step with no password, CAPTCHA, security questions, or OTP, and routes email via history state', async () => {
  const regPath = path.join(srcDir, 'views/RegisterView.vue')
  const source = await fs.readFile(regPath, 'utf8')

  assert.doesNotMatch(source, /type="password"|getCaptcha|getSecurityQuestions|verifyRegistrationOtp|PasswordStrength/i)
  assert.match(source, /router\.push\(\{\s*name:\s*'CheckEmail',\s*state:\s*\{\s*email\s*\},?\s*\}\)/)

  const code = compileSfcTemplate(source, regPath, 'register-v1-test')
  const vueModule = await import('vue')
  const renderFn = new Function(
    'require',
    `${code.replace(/import \{([^}]+)\} from ["']vue["'];?/g, (_, names) => `const {${names.replace(/\s+as\s+/g, ': ')}} = require("vue");`).replace(/export function render/, 'return function render')}`
  )((id) => {
    if (id === 'vue') return vueModule
    throw new Error(`Unexpected import ${id}`)
  })

  const Stub = defineComponent({ template: '<div><slot /><slot name="actions" /></div>' })
  const Comp = defineComponent({
    components: { AuthShell: Stub, RouterLink: Stub, CircleAlert: Stub, LoaderCircle: Stub },
    data: () => ({
      PORTAL_CONSENT,
      form: { firstName: 'Asha', lastName: 'Verma', email: 'asha@example.com', mobile: '9876543210', consentAccepted: false },
      fieldErrors: {},
      errorMessage: '',
      loading: false,
      shaking: false,
    }),
    methods: {
      handleSignUp: () => {},
      clearFieldError: () => {},
    },
    render: renderFn,
  })

  const html = await renderToString(createSSRApp(Comp))
  assert.doesNotMatch(html, /type="password"/)
  assert.doesNotMatch(html, /captcha/i)
  assert.match(html, /id="firstName"/)
  assert.match(html, /id="lastName"/)
  assert.match(html, /id="email"/)
  assert.match(html, /id="mobile"/)
  assert.match(html, /type="checkbox"/)
})

test('CheckEmailView shows verification-link guidance without resend button and AuthShell removes one-time code text', async () => {
  const [checkSource, shellSource, routerSource] = await Promise.all([
    fs.readFile(path.join(srcDir, 'views/CheckEmailView.vue'), 'utf8'),
    fs.readFile(path.join(srcDir, 'components/AuthShell.vue'), 'utf8'),
    fs.readFile(path.join(srcDir, 'router/index.js'), 'utf8'),
  ])

  assert.match(checkSource, /window\.history\.state\?\.email/)
  assert.doesNotMatch(checkSource, /resend/i)
  assert.doesNotMatch(shellSource, /one-time/i)
  assert.doesNotMatch(shellSource, /verify-registration-otp/)
  assert.match(routerSource, /path:\s*'\/check-email'/)
  assert.doesNotMatch(routerSource, /verify-registration-otp/)
  // The emailed link expires (Frappe default 20 minutes); the screen says so.
  assert.match(checkSource, /expires after 20 minutes/)
  assert.match(checkSource, /sign up again/i)
  // Frappe lands customers on /customer/ after set-password; root goes via the auth guard.
  assert.match(routerSource, /path:\s*'\/',\s*redirect:\s*'\/dashboard'/)
})
