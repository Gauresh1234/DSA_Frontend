<script setup>
import { KeyRound, MailCheck, ShieldCheck } from '@lucide/vue'
import FinConnectLogo from './FinConnectLogo.vue'
import ConnectionNetwork from './ConnectionNetwork.vue'

/*
 * Shared shell for the customer authentication screens.
 *
 * Desktop: a rounded navy showcase panel on the left (logo, headline,
 * an interactive visual) and the form on the right.
 * Tablet / mobile: the showcase is hidden and a compact top bar with the
 * logo is shown instead.
 *
 * Slots
 *  - default:  page content (form)
 *  - topbar:   right-hand action in the top bar (e.g. "Log in")
 *  - showcase: replaces the default ConnectionNetwork visual
 */
defineProps({
  badge: { type: String, default: 'Customer portal' },
  title: { type: String, required: true },
  highlight: { type: String, default: '' },
  description: { type: String, default: '' },
  // Maximum width of the form column, e.g. '440px'
  contentWidth: { type: String, default: '440px' },
})

const year = new Date().getFullYear()

// Each card links to the page that delivers that feature.
const features = [
  { to: '/login', title: 'Secure sign-in', text: 'Protected sessions', icon: ShieldCheck, color: '#2F6FEB' },
  { to: '/verify-registration-otp', title: 'Verified accounts', text: 'Email one-time code', icon: MailCheck, color: '#0E9F77' },
  { to: '/forgot-password', title: 'Guided recovery', text: 'Reset in 3 steps', icon: KeyRound, color: '#D9A323' },
]
</script>

<template>
  <div class="fc-auth">
    <aside class="fc-showcase" aria-label="About FinConnect">
      <div class="fc-showcase__top">
        <span class="fc-showcase__logo">
          <FinConnectLogo variant="dark" :height="44" />
        </span>
        <span class="fc-showcase__badge">
          <span class="fc-live-dot" aria-hidden="true"></span>
          {{ badge }}
        </span>
      </div>

      <div>
        <p class="fc-showcase__headline">
          {{ title }}
          <span v-if="highlight">{{ highlight }}</span>
        </p>
        <p v-if="description" class="fc-showcase__text">{{ description }}</p>
      </div>

      <div class="fc-showcase__body">
        <slot name="showcase">
          <ConnectionNetwork />
        </slot>
      </div>

      <div class="fc-showcase__footer">
        <nav class="fc-features" aria-label="FinConnect features">
          <RouterLink
            v-for="item in features"
            :key="item.to"
            :to="item.to"
            class="fc-feature"
            :style="{ '--f': item.color }"
          >
            <span class="fc-feature__icon"><component :is="item.icon" :size="16" aria-hidden="true" /></span>
            <span class="fc-feature__text">
              <strong>{{ item.title }}</strong>
              <small>{{ item.text }}</small>
            </span>
          </RouterLink>
        </nav>
        <span class="fc-showcase__copy">&copy; {{ year }} FinConnect &middot; Connecting Finance Partners</span>
      </div>
    </aside>

    <div class="fc-auth-main">
      <header class="fc-auth-topbar">
        <span class="fc-auth-topbar__logo">
          <FinConnectLogo variant="light" :height="34" />
        </span>

        <div class="fc-auth-topbar__action">
          <slot name="topbar" />
        </div>
      </header>

      <main class="fc-auth-content" :style="{ '--fc-auth-width': contentWidth }">
        <slot />
      </main>

      <footer class="fc-auth-footer">
        <nav class="fc-auth-footer__links" aria-label="Legal and help">
          <RouterLink to="/terms" class="fc-link fc-link--quiet">Terms</RouterLink>
          <RouterLink to="/privacy" class="fc-link fc-link--quiet">Privacy</RouterLink>
          <RouterLink to="/help" class="fc-link fc-link--quiet">Help</RouterLink>
        </nav>
        &copy; {{ year }} FinConnect &middot; Connecting Finance Partners
      </footer>
    </div>
  </div>
</template>
