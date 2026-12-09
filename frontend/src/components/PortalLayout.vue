<script setup>
import { useSlots } from 'vue'
import FinConnectLogo from '@/components/auth/FinConnectLogo.vue'

/*
 * Shared page shell for every FinConnect screen.
 *
 *  - White header bar: logo, page context and the `actions` slot.
 *  - Body: an optional `nav` column (step list) beside one white sheet
 *    that holds the default slot.
 *  - Footer: Terms, Privacy and Help.
 *
 * width: 'wide' (nav + sheet, or a full-width sheet), 'narrow' for a
 * single task such as login, or 'reading' for text pages.
 */
const props = defineProps({
  context: { type: String, default: 'Customer portal' },
  width: {
    type: String,
    default: 'wide',
    validator: value => ['wide', 'narrow', 'reading'].includes(value),
  },
  homeTo: { type: String, default: '/login' },
})

const slots = useSlots()
const year = new Date().getFullYear()
</script>

<template>
  <div class="fc-shell">
    <header class="fc-header">
      <div class="fc-header__bar">
        <RouterLink :to="props.homeTo" class="fc-brand" aria-label="FinConnect home">
          <FinConnectLogo variant="light" :height="30" />
          <span class="fc-brand__context">{{ props.context }}</span>
        </RouterLink>

        <div v-if="slots.actions" class="fc-header__actions">
          <slot name="actions" />
        </div>
      </div>
    </header>

    <main
      class="fc-page"
      :class="{
        'fc-page--narrow': props.width === 'narrow',
        'fc-page--reading': props.width === 'reading',
      }"
    >
      <nav v-if="slots.nav" class="fc-nav" aria-label="Steps">
        <slot name="nav" />
      </nav>

      <section class="fc-sheet">
        <slot />
      </section>
    </main>

    <footer class="fc-footer">
      <span>&copy; {{ year }} FinConnect</span>
      <nav aria-label="Legal and help">
        <RouterLink to="/terms">Terms</RouterLink>
        <RouterLink to="/privacy">Privacy</RouterLink>
        <RouterLink to="/help">Help</RouterLink>
      </nav>
    </footer>
  </div>
</template>
