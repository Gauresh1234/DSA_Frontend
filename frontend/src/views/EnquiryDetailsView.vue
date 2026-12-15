<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PortalLayout from '@/components/PortalLayout.vue'
import { addEnquiryDocuments, addEnquiryReply, getApiErrorMessage, getEnquiry } from '@/services/api'
import { getEnquiryProgress, getEnquiryStage, maskPan } from '@/services/enquiryProgress'
import { logoutCustomerSession } from '@/services/session'

const route = useRoute()
const router = useRouter()
const reply = ref('')
const replySent = ref(false)
const sendingReply = ref(false)
const uploadingDoc = ref(false)
const uploadSuccess = ref('')
const loading = ref(true)
const loadError = ref('')
const actionError = ref('')
const loggingOut = ref(false)
const logoutError = ref('')
const enquiry = ref(null)
const enquiryId = computed(() => String(route.params.id || ''))
const enquiryCode = computed(() => enquiry.value?.enquiryCode || enquiryId.value)
const formData = computed(() => enquiry.value?.formData || {})
const application = computed(() => ({
  title: enquiry.value?.product || 'Loan enquiry',
  amount: `₹${formData.value.amount || '0'} lakh`,
  started: formatDate(enquiry.value?.createdAt),
  updated: formatDate(enquiry.value?.updatedAt),
  status: String(enquiry.value?.status || 'draft').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase()),
}))
const statusStage = computed(() => getEnquiryStage(enquiry.value?.status))
const sections = computed(() => [
  { name: 'Loan need', value: `₹${formData.value.amount || '—'} lakh · ${formData.value.tenure || '—'} years` },
  { name: 'About you', value: [formData.value.firstName, formData.value.lastName].filter(Boolean).join(' ') || 'Not provided' },
  { name: 'PAN details', value: maskPan(formData.value.documents) || 'Not completed' },
  { name: 'Work and income', value: [formData.value.employment, formData.value.employer, formData.value.income && `₹${formData.value.income}/month`].filter(Boolean).join(' · ') || 'Not provided' },
  { name: 'Property', value: [formData.value.propertyName, formData.value.propertyValue && `₹${formData.value.propertyValue}`].filter(Boolean).join(' · ') || 'Not provided' },
  { name: 'Co-applicants', value: formData.value.coApplicant || 'None added' },
  { name: 'Documents', value: `${enquiry.value?.documents?.length || 0} uploaded` },
  { name: 'Eligibility and lender', value: formData.value.lender || 'Not selected' },
])
const history = computed(() => (enquiry.value?.history || []).slice().reverse().map((event, index) => ({
  visit: `Update ${index + 1} · ${formatDate(event.at)}`,
  items: [event.detail || event.action],
})))
const documents = computed(() => enquiry.value?.documents || [])
const replies = computed(() => (Array.isArray(enquiry.value?.replies) ? enquiry.value.replies : []))

function formatDate(value) {
  return value ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : 'just now'
}

function formatDateTime(value) {
  return value
    ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
    : 'just now'
}

async function loadEnquiry() {
  loading.value = true
  loadError.value = ''
  try {
    enquiry.value = await getEnquiry(enquiryId.value)
  } catch (error) {
    if (error.response?.status === 401) {
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    loadError.value = getApiErrorMessage(error, 'Could not load this enquiry.')
  } finally {
    loading.value = false
  }
}

function editSection(index) {
  router.push({ name: 'NewEnquiry', query: { edit: String(index), id: enquiryId.value } })
}

async function sendReply() {
  if (sendingReply.value) return
  actionError.value = ''
  replySent.value = false
  uploadSuccess.value = ''
  if (!reply.value.trim()) {
    actionError.value = 'Write a reply before sending it.'
    return
  }
  sendingReply.value = true
  try {
    enquiry.value = await addEnquiryReply(enquiryId.value, reply.value.trim())
    replySent.value = true
    reply.value = ''
  } catch (error) {
    if (error.response?.status === 401) {
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    actionError.value = getApiErrorMessage(error, 'Could not send your reply.')
  } finally {
    sendingReply.value = false
  }
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
    reader.readAsDataURL(file)
  })
}

async function uploadDocument(event) {
  if (uploadingDoc.value) return
  actionError.value = ''
  uploadSuccess.value = ''
  replySent.value = false
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
  const size = (enquiry.value.documents || []).reduce((total, item) => total + Number(item.size || 0), 0) + file.size
  if (!allowed.includes(file.type) || size > 5 * 1024 * 1024) {
    actionError.value = 'Choose a PDF, PNG, JPEG or WebP file, keeping total uploads under 5 MB.'
    return
  }
  uploadingDoc.value = true
  try {
    const document = { name: file.name, type: file.type, size: file.size, dataUrl: await readFile(file) }
    enquiry.value = await addEnquiryDocuments(enquiryId.value, [document])
    uploadSuccess.value = `${file.name} uploaded.`
  } catch (error) {
    if (error.response?.status === 401) {
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    actionError.value = getApiErrorMessage(error, error.message || 'Could not upload this document.')
  } finally {
    uploadingDoc.value = false
  }
}

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  logoutError.value = ''
  try {
    const result = await logoutCustomerSession({ router })
    if (!result.ok) {
      logoutError.value = result.message
    }
  } finally {
    loggingOut.value = false
  }
}

onMounted(loadEnquiry)
</script>

<template>
  <PortalLayout context="Loan enquiry" home-to="/dashboard" width="reading">
    <template #actions>
      <RouterLink to="/dashboard" class="fc-btn fc-btn--secondary">My enquiries</RouterLink>
      <button type="button" class="fc-btn fc-btn--secondary" :disabled="loggingOut" @click="handleLogout">
        {{ loggingOut ? 'Logging out…' : 'Log out' }}
      </button>
    </template>

    <div v-if="logoutError" class="fc-alert fc-alert--error" role="alert">{{ logoutError }}</div>
    <div v-if="loading" class="fc-stack-m" role="status">Loading your enquiry…</div>
    <div v-else-if="loadError" class="fc-alert fc-alert--error" role="alert">{{ loadError }}</div>
    <div v-else-if="enquiry" class="enquiry-detail">
      <RouterLink to="/dashboard" class="fc-link enquiry-back">← My enquiries</RouterLink>
      <div class="enquiry-detail__heading">
        <div><h1 class="fc-h1">{{ application.title }} · {{ application.amount }}</h1><p class="fc-note">{{ enquiryCode }} · started {{ application.started }} · last updated {{ application.updated }}</p></div>
        <span class="fc-chip" :class="enquiry.status === 'draft' ? 'fc-chip--wait' : 'fc-chip--info'">{{ application.status }}</span>
      </div>

      <div v-if="enquiry.status === 'draft'" class="fc-stack-xs">
        <div class="fc-split"><span>Enquiry progress</span><strong>Step {{ enquiry.currentStep + 1 }} of 10</strong></div>
        <div class="fc-progress" role="progressbar" :aria-valuenow="getEnquiryProgress(enquiry)" aria-valuemin="0" aria-valuemax="100"><span :style="{ width: `${getEnquiryProgress(enquiry)}%` }"></span></div>
      </div>
      <div v-else class="detail-progress" aria-label="Application progress">
        <div v-for="(stage, index) in ['Submitted', 'Documents verified', 'With lender', 'Sanctioned', 'Disbursed']" :key="stage" :class="{ 'is-done': index < statusStage, 'is-current': index === statusStage }"><span></span><small>{{ stage }}</small></div>
      </div>

      <div v-if="enquiry.status === 'with_lender'" class="fc-alert fc-alert--info" role="status">
        <p>Your enquiry is currently with a lender for review. You can send a message or upload supporting documents below.</p>
      </div>

      <section v-if="enquiry.status !== 'draft'" class="detail-section" aria-labelledby="updates-title">
        <div>
          <h2 id="updates-title" class="fc-h2">Updates and documents</h2>
          <p class="fc-note">Send a message or attach supporting documents for your advisor.</p>
        </div>

        <div v-if="replies.length" class="reply-list" aria-label="Previous replies">
          <article v-for="(item, index) in replies" :key="`${item.at || index}-${index}`" class="reply-card">
            <div class="reply-card__meta">
              <strong>{{ item.sender === 'customer' ? 'You' : 'FinConnect' }}</strong>
              <small>{{ formatDateTime(item.at) }}</small>
            </div>
            <p>{{ item.message }}</p>
          </article>
        </div>

        <label class="fc-field">
          <span class="fc-label">Your reply</span>
          <textarea v-model="reply" class="fc-input" rows="3" placeholder="Write a message for your advisor"></textarea>
        </label>
        <div v-if="replySent" class="fc-alert fc-alert--success" role="status">Your reply was saved.</div>
        <div v-if="uploadSuccess" class="fc-alert fc-alert--success" role="status">{{ uploadSuccess }}</div>
        <div v-if="actionError" class="fc-alert fc-alert--error" role="alert">{{ actionError }}</div>
        <div class="fc-row-wrap">
          <button type="button" class="fc-btn" :disabled="sendingReply" @click="sendReply">
            {{ sendingReply ? 'Sending…' : 'Send reply' }}
          </button>
          <label class="fc-btn fc-btn--secondary upload-button" :aria-disabled="uploadingDoc">
            {{ uploadingDoc ? 'Uploading…' : 'Upload document' }}
            <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" hidden :disabled="uploadingDoc" @change="uploadDocument">
          </label>
        </div>
        <p class="fc-note">PDF, PNG, JPEG or WebP · 5 MB total maximum across all files.</p>
      </section>
      <div v-else-if="actionError" class="fc-alert fc-alert--error" role="alert">{{ actionError }}</div>

      <section v-if="documents.length" class="detail-section">
        <div><h2 class="fc-h2">Uploaded documents</h2><p class="fc-note">Your files are attached to this enquiry.</p></div>
        <div class="fc-list"><div v-for="(doc, index) in documents" :key="`${doc.name}-${index}`" class="fc-row"><a :href="doc.dataUrl" :download="doc.name">{{ doc.name }}</a><small>{{ Math.ceil(doc.size / 1024) }} KB</small></div></div>
      </section>

      <section class="detail-section">
        <div>
          <h2 class="fc-h2">Your details</h2>
          <p class="fc-note">
            {{ enquiry.status === 'draft' ? 'Edit any section.' : 'Contact your advisor to change submitted details.' }}
          </p>
        </div>
        <div class="fc-list">
          <div v-for="(section, index) in sections" :key="section.name" class="fc-row detail-data-row">
            <div class="fc-row__main"><strong>{{ section.name }}</strong><small>{{ section.value }}</small></div>
            <button v-if="enquiry.status === 'draft'" type="button" class="fc-btn fc-btn--secondary" @click="editSection(index)">Edit</button>
          </div>
        </div>
      </section>

      <section class="detail-section">
        <div><h2 class="fc-h2">History</h2><p class="fc-note">Every visit is kept as an episode, newest first.</p></div>
        <article v-for="episode in history" :key="episode.visit" class="history-card">
          <strong>{{ episode.visit }}</strong>
          <ul><li v-for="item in episode.items" :key="item">{{ item }}</li></ul>
        </article>
        <p v-if="!history.length" class="fc-note">Your progress and updates will appear here.</p>
      </section>
    </div>
  </PortalLayout>
</template>

<style scoped>
.enquiry-detail { display: flex; flex-direction: column; gap: 20px; }
.enquiry-back { align-self: flex-start; text-decoration: none; font-size: 14px; }
.enquiry-detail__heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.enquiry-detail__heading .fc-h1 { margin-bottom: 6px; }
.detail-progress { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.detail-progress span { display: block; height: 6px; border-radius: 99px; background: var(--fc-line); }
.detail-progress .is-done span { background: var(--fc-green); }
.detail-progress .is-current span { background: var(--fc-blue); }
.detail-progress small { display: block; margin-top: 6px; color: var(--fc-muted); font-size: 12px; }
.detail-progress .is-current small { color: var(--fc-blue-deep); font-weight: 600; }
.reply-list { display: flex; flex-direction: column; gap: 10px; }
.reply-card { padding: 12px 14px; border: 1px solid var(--fc-line); border-radius: 10px; background: var(--fc-surface); }
.reply-card__meta { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 6px; }
.reply-card__meta strong { font-size: 13px; }
.reply-card__meta small { color: var(--fc-muted); font-size: 12px; }
.reply-card p { margin: 0; color: var(--fc-ink-2); font-size: 14px; line-height: 1.5; white-space: pre-wrap; }
.upload-button { position: relative; cursor: pointer; }
.detail-section { display: flex; flex-direction: column; gap: 10px; }
.detail-section h2 { margin-bottom: 4px; }
.detail-section .fc-note { margin: 0; }
.detail-data-row { align-items: center; }
.detail-data-row strong,.detail-data-row small { display: block; }
.detail-data-row strong { font-size: 13px; }
.detail-data-row small { margin-top: 3px; color: var(--fc-muted); font-size: 12px; }
.history-card { padding: 12px 14px; border: 1px solid var(--fc-line); border-radius: 10px; }
.history-card strong { font-size: 13px; }
.history-card ul { display: grid; gap: 4px; margin: 7px 0 0; padding-left: 18px; color: var(--fc-ink-2); font-size: 12px; }
@media (max-width: 600px) { .enquiry-detail__heading { flex-direction: column; } .detail-progress small { font-size: 10px; } }
</style>
