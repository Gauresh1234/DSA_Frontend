import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const detailsPath = path.resolve(__dirname, '../src/views/EnquiryDetailsView.vue')

test('EnquiryDetailsView removes hardcoded lender prompt, renders neutral with_lender text, replies, general upload, and hides Edit after submission', async () => {
  const source = await fs.readFile(detailsPath, 'utf8')

  for (const forbidden of [
    '26 Nov 2026',
    'Sea View Residency',
    'Priya Mehta',
    'Approved building plan',
    'OC / CC or builder NOC',
  ]) {
    assert.equal(source.includes(forbidden), false, `Found hardcoded fake text: ${forbidden}`)
  }

  const { descriptor } = parse(source)
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: detailsPath,
    id: 'enquiry-details-test',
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

  const PortalLayoutStub = defineComponent({
    template: '<div><slot name="actions" /><slot /></div>',
  })
  const RouterLinkStub = defineComponent({
    props: ['to'],
    template: '<a><slot /></a>',
  })

  function renderWithState(state) {
    const Comp = defineComponent({
      components: { PortalLayout: PortalLayoutStub, RouterLink: RouterLinkStub },
      data: () => state,
      methods: {
        getEnquiryProgress: () => 100,
        formatDateTime: (v) => String(v),
        editSection: () => {},
        sendReply: () => {},
        uploadDocument: () => {},
        handleLogout: () => {},
      },
      render: renderFn,
    })
    return renderToString(createSSRApp(Comp))
  }

  const withLenderHtml = await renderWithState({
    loading: false,
    loadError: '',
    logoutError: '',
    actionError: '',
    loggingOut: false,
    reply: '',
    replySent: false,
    sendingReply: false,
    uploadingDoc: false,
    uploadSuccess: '',
    enquiryId: '101',
    enquiryCode: 'FC-101',
    enquiry: {
      id: 101,
      enquiryCode: 'FC-101',
      status: 'with_lender',
      currentStep: 10,
      documents: [{ name: 'pan.pdf', size: 2048, dataUrl: 'data:application/pdf;base64,AA==' }],
      replies: [
        { sender: 'customer', message: 'Here is my latest salary slip.', at: '2026-12-01T10:00:00.000Z' },
      ],
    },
    application: { title: 'Home loan', amount: '₹50 lakh', started: '1 Dec 2026', updated: '2 Dec 2026', status: 'With Lender' },
    statusStage: 2,
    sections: [{ name: 'Loan need', value: '₹50 lakh · 20 years' }],
    history: [],
    documents: [{ name: 'pan.pdf', size: 2048, dataUrl: 'data:application/pdf;base64,AA==' }],
    replies: [
      { sender: 'customer', message: 'Here is my latest salary slip.', at: '2026-12-01T10:00:00.000Z' },
    ],
  })

  assert.match(withLenderHtml, />FC-101 · started/)
  assert.doesNotMatch(withLenderHtml, />101 · started/)
  assert.match(withLenderHtml, /currently with a lender/i)
  assert.match(withLenderHtml, /Here is my latest salary slip\./)
  assert.match(withLenderHtml, /Upload document/)
  assert.match(withLenderHtml, /Send reply/)
  assert.match(withLenderHtml, /Contact your advisor to change submitted details\./)
  assert.equal((withLenderHtml.match(/<input[^>]*type="file"/g) || []).length, 1)
  assert.doesNotMatch(withLenderHtml, />Edit<\/button>/)

  const draftHtml = await renderWithState({
    loading: false,
    loadError: '',
    logoutError: '',
    actionError: '',
    loggingOut: false,
    reply: '',
    replySent: false,
    sendingReply: false,
    uploadingDoc: false,
    uploadSuccess: '',
    enquiryId: '102',
    enquiryCode: 'FC-102',
    enquiry: { id: 102, enquiryCode: 'FC-102', status: 'draft', currentStep: 2, documents: [], replies: [] },
    application: { title: 'Home loan', amount: '₹50 lakh', started: '1 Dec 2026', updated: '2 Dec 2026', status: 'Draft' },
    statusStage: -1,
    sections: [{ name: 'Loan need', value: '₹50 lakh · 20 years' }],
    history: [],
    documents: [],
    replies: [],
  })

  assert.match(draftHtml, />Edit<\/button>/)
})
