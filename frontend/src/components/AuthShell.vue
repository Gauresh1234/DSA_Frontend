<script setup>
import { useSlots } from 'vue'
import { KeyRound, MailCheck, ShieldCheck } from '@lucide/vue'
import FinConnectLogo from '@/components/auth/FinConnectLogo.vue'

/*
 * Split-screen shell for login, signup, email verification and password
 * reset.
 *
 *  - Left: full-height navy brand panel with the gold logo, a headline
 *    and the `panel` slot (a step list on multi-step pages, otherwise
 *    links to the account features).
 *  - Right: top bar with the `actions` slot, then one white form card.
 *
 * Below 1000px the panel shrinks to a navy header strip.
 */
const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  cardWidth: { type: String, default: '480px' },
})

const slots = useSlots()
const year = new Date().getFullYear()

const features = [
  { to: '/login', title: 'Secure log-in', text: 'Sessions end automatically', icon: ShieldCheck },
  { to: '/verify-registration-otp', title: 'Verified accounts', text: 'One-time code by email', icon: MailCheck },
  { to: '/forgot-password', title: 'Password recovery', text: 'Reset in three steps', icon: KeyRound },
]
</script>

<template>
  <div class="as">
    <aside class="as-panel" aria-label="FinConnect">
      <RouterLink to="/login" class="as-panel__logo" aria-label="FinConnect home">
        <FinConnectLogo variant="dark" :height="40" />
      </RouterLink>

      <div class="as-panel__intro">
        <p class="as-panel__title">{{ props.title }}</p>
        <p v-if="props.description" class="as-panel__text">{{ props.description }}</p>
      </div>

      <div class="as-panel__body">
        <slot name="panel">
          <nav class="as-features" aria-label="Account features">
            <RouterLink v-for="item in features" :key="item.to" :to="item.to" class="as-feature">
              <span class="as-feature__icon"><component :is="item.icon" :size="18" aria-hidden="true" /></span>
              <span>
                <strong>{{ item.title }}</strong>
                <small>{{ item.text }}</small>
              </span>
            </RouterLink>
          </nav>
        </slot>
      </div>

      <p class="as-panel__copy">&copy; {{ year }} FinConnect. Connecting finance partners.</p>
    </aside>

    <div class="as-main">
      <header class="as-top">
        <RouterLink to="/login" class="as-top__logo" aria-label="FinConnect home">
          <FinConnectLogo variant="dark" :height="28" />
        </RouterLink>
        <div v-if="slots.actions" class="as-top__actions">
          <slot name="actions" />
        </div>
      </header>

      <main class="as-content">
        <div class="as-card" :style="{ maxWidth: props.cardWidth }">
          <slot />
        </div>
      </main>

      <footer class="as-foot">
        <RouterLink to="/terms">Terms</RouterLink>
        <RouterLink to="/privacy">Privacy</RouterLink>
        <RouterLink to="/help">Help</RouterLink>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.as {
  display: grid;
  grid-template-columns: minmax(380px, 40%) minmax(0, 1fr);
  min-height: 100vh;
}

/* ---------- Brand panel ---------- */

.as-panel {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 36px;
  height: 100vh;
  padding: 40px clamp(28px, 4vw, 56px);
  overflow-y: auto;
  color: #FFFFFF;
  background-color: var(--fc-navy);
  /* faint dot grid: a ledger-paper texture, not a gradient wash */
  background-image: radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px);
  background-size: 22px 22px;
}

/* The dark logo crop has a near-black backdrop; "lighten" lets the
   navy show through it so the mark sits cleanly on the panel. */
.as-panel__logo,
.as-top__logo {
  mix-blend-mode: lighten;
}

.as-panel__logo {
  display: flex;
  align-self: flex-start;
  border-radius: 6px;
}

.as-panel__logo:focus-visible,
.as-top__logo:focus-visible {
  outline: 2px solid var(--fc-gold-light);
  outline-offset: 4px;
}

.as-panel__intro {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 440px;
}

.as-panel__title {
  margin: 0;
  font-family: var(--fc-display);
  font-size: clamp(28px, 2.6vw, 36px);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.015em;
}

.as-panel__text {
  margin: 0;
  color: rgba(255, 255, 255, 0.7);
  font-size: 16px;
  line-height: 1.6;
}

.as-panel__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 20px;
  max-width: 440px;
}

.as-panel__copy {
  margin: 0;
  color: rgba(255, 255, 255, 0.45);
  font-size: 13px;
}

.as-features {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.as-feature {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  color: #FFFFFF;
  text-decoration: none;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.as-feature:hover {
  border-color: rgba(217, 163, 35, 0.6);
  color: #FFFFFF;
  background: rgba(255, 255, 255, 0.05);
}

.as-feature:focus-visible {
  outline: 2px solid var(--fc-gold-light);
  outline-offset: 2px;
}

.as-feature__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  color: var(--fc-gold-light);
  background: rgba(217, 163, 35, 0.14);
}

.as-feature strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
}

.as-feature small {
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
}

/* ---------- Form side ---------- */

.as-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 100vh;
}

.as-top {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 20px clamp(20px, 4vw, 48px);
}

.as-top__logo {
  display: none;
  margin-right: auto;
  border-radius: 6px;
}

.as-top__actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.as-top__actions :deep(.fc-header__who) {
  color: var(--fc-muted);
  font-size: 14px;
}

.as-content {
  display: flex;
  flex: 1;
  align-items: flex-start;
  justify-content: center;
  padding: clamp(8px, 4vh, 48px) clamp(16px, 4vw, 48px) 32px;
}

.as-card {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  padding: 36px;
  border: 1px solid var(--fc-line);
  border-radius: 16px;
  background: var(--fc-surface);
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
}

.as-foot {
  display: flex;
  justify-content: center;
  gap: 20px;
  padding: 0 24px 28px;
  font-size: 13px;
}

.as-foot a {
  color: var(--fc-muted);
}

.as-foot a:hover {
  color: var(--fc-blue);
}

/* ---------- Small screens: panel becomes a navy header strip ---------- */

@media (max-width: 1000px) {
  .as {
    grid-template-columns: minmax(0, 1fr);
  }

  .as-panel {
    display: none;
  }

  .as-top {
    justify-content: space-between;
    padding: 12px 16px;
    background: var(--fc-navy);
  }

  .as-top__logo {
    display: flex;
  }

  .as-top__actions :deep(.fc-header__who) {
    display: none;
  }
}

@media (max-width: 600px) {
  .as-content {
    padding: 16px 12px 24px;
  }

  .as-card {
    padding: 22px 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .as-feature {
    transition: none;
  }
}
</style>
