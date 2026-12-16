import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')

test('ForgotPasswordView is a single-step email reset that renders the server message and no OTP or password inputs', async () => {
  const forgotPath = path.join(srcDir, 'views/ForgotPasswordView.vue')
  const source = await fs.readFile(forgotPath, 'utf8')

  assert.doesNotMatch(source, /OtpInput|verifyPasswordResetOtp|resetPassword|type="password"/)
  assert.match(source, /requestPasswordReset/)

  const { descriptor } = parse(source)
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: forgotPath,
    id: 'forgot-v1-test',
  })
  assert.equal(compiled.errors.length, 0)

  const vueModule = await import('vue')
  const renderFn = new Function(
    'require',
    `${compiled.code
      .replace(/import \{([^}]+)\} from ["']vue["'];?/g, (_, names) => `const {${names.replace(/\s+as\s+/g, ': ')}} = require("vue");`)
      .replace(/export function render/, 'return function render')}`
  )((id) => {
    if (id === 'vue') return vueModule
    throw new Error(`Unexpected import ${id}`)
  })

  const Stub = defineComponent({ template: '<div><slot /><slot name="actions" /><slot name="panel" /></div>' })
  const requestView = defineComponent({
    components: { AuthShell: Stub, RouterLink: Stub, Check: Stub, CircleAlert: Stub, CircleCheck: Stub, LoaderCircle: Stub },
    data: () => ({
      email: '',
      loading: false,
      sent: false,
      shaking: false,
      errorMessage: '',
      emailError: '',
      serverMessage: '',
      journey: [
        { key: 'email', label: 'Enter your email', state: 'current' },
        { key: 'link', label: 'Follow the reset link', state: 'upcoming' },
      ],
    }),
    methods: { handleResetRequest: () => {}, resetForm: () => {} },
    render: renderFn,
  })

  const requestHtml = await renderToString(createSSRApp(requestView))
  assert.match(requestHtml, /name="email"/)
  assert.match(requestHtml, /Send reset link/)
  assert.doesNotMatch(requestHtml, /type="password"|Verification code|Step 1 of 3/i)

  const sentView = defineComponent({
    components: { AuthShell: Stub, RouterLink: Stub, Check: Stub, CircleAlert: Stub, CircleCheck: Stub, LoaderCircle: Stub },
    data: () => ({
      email: 'asha@example.com',
      loading: false,
      sent: true,
      shaking: false,
      errorMessage: '',
      emailError: '',
      serverMessage: 'If an account exists for this email, password reset instructions have been sent.',
      journey: [
        { key: 'email', label: 'Enter your email', state: 'done' },
        { key: 'link', label: 'Follow the reset link', state: 'current' },
      ],
    }),
    methods: { handleResetRequest: () => {}, resetForm: () => {} },
    render: renderFn,
  })

  const sentHtml = await renderToString(createSSRApp(sentView))
  assert.match(sentHtml, /If an account exists for this email, password reset instructions have been sent\./)
  assert.match(sentHtml, /Back to log in/)
})
