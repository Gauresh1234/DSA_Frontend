<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: 'Leave this enquiry?' },
  message: {
    type: String,
    default: 'Your answers are not saved. If you leave now, you will need to fill them in again.',
  },
})

const emit = defineEmits(['stay', 'leave'])

const dialog = ref(null)

watch(
  () => props.open,
  open => {
    if (open) dialog.value?.showModal()
    else dialog.value?.close()
  },
  { flush: 'post' }
)

/* The browser can close a dialog by itself (Escape); that means "stay". */
function handleClose() {
  if (props.open) emit('stay')
}
</script>

<template>
  <dialog ref="dialog" class="cl" aria-labelledby="cl-title" @close="handleClose">
    <h2 id="cl-title" class="fc-h2">{{ title }}</h2>
    <p class="fc-note">{{ message }}</p>
    <div class="cl__actions">
      <button type="button" class="fc-btn fc-btn--secondary" @click="emit('leave')">Leave</button>
      <button type="button" class="fc-btn" autofocus @click="emit('stay')">Keep editing</button>
    </div>
  </dialog>
</template>

<style scoped>
.cl {
  width: min(420px, calc(100vw - 32px));
  margin: auto;
  padding: 24px;
  border: 0;
  border-radius: 18px;
  color: var(--fc-ink);
  background: var(--fc-surface);
  box-shadow: 0 24px 60px rgba(11, 42, 94, 0.28);
}

.cl::backdrop {
  background: rgba(11, 23, 48, 0.5);
}

.cl__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}
</style>
