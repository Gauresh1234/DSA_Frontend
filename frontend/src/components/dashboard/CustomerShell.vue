<script setup>
import { computed } from 'vue'
import { Calculator, House, LoaderCircle, LogOut, Plus, UserRound } from '@lucide/vue'

import FinConnectLogo from '@/components/auth/FinConnectLogo.vue'

/* Header, footer and phone tab bar shared by the signed-in customer pages. */
const props = defineProps({
  customer: { type: Object, default: null },
  /* What the navigation highlights: a dashboard section, or 'profile'. */
  active: { type: String, default: '' },
  loggingOut: { type: Boolean, default: false },
})

const emit = defineEmits(['navigate', 'logout'])

const NAV = [
  { id: 'home', label: 'Home' },
  { id: 'calculator', label: 'EMI calculator' },
]

/* Bottom bar on phones, followed by the link to the profile page. */
const TABS = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'new', label: 'New enquiry', icon: Plus },
  { id: 'calculator', label: 'EMI', icon: Calculator },
]

const currentYear = new Date().getFullYear()

const fullName = computed(() =>
  props.customer ? `${props.customer.firstName || ''} ${props.customer.lastName || ''}`.trim() : ''
)

const initials = computed(() => {
  const first = props.customer?.firstName?.[0] ?? ''
  const last = props.customer?.lastName?.[0] ?? ''
  return (first + last).toUpperCase() || '?'
})
</script>

<template>
  <div class="db">
    <header class="db-top">
      <div class="db-top__bar">
        <RouterLink to="/dashboard" class="db-logo" aria-label="FinConnect home">
          <FinConnectLogo variant="light" :height="30" />
        </RouterLink>

        <nav class="db-nav" aria-label="Dashboard sections">
          <button
            v-for="item in NAV"
            :key="item.id"
            type="button"
            class="db-nav__item"
            :class="{ 'is-active': active === item.id }"
            :aria-current="active === item.id ? 'location' : undefined"
            :disabled="!customer"
            @click="emit('navigate', item.id)"
          >
            {{ item.label }}
          </button>
          <RouterLink to="/help" class="db-nav__item">Help</RouterLink>
        </nav>

        <div v-if="customer" class="db-me">
          <RouterLink
            to="/profile"
            class="db-me__profile"
            :class="{ 'is-active': active === 'profile' }"
            :aria-label="`${fullName}, your profile`"
          >
            <span class="db-avatar" aria-hidden="true">{{ initials }}</span>
            <span class="db-me__name">{{ fullName }}</span>
          </RouterLink>
          <button
            type="button"
            class="fc-btn fc-btn--secondary db-me__logout"
            :aria-label="loggingOut ? 'Logging out' : 'Log out'"
            :disabled="loggingOut"
            @click="emit('logout')"
          >
            <LoaderCircle v-if="loggingOut" class="fc-spin" :size="16" aria-hidden="true" />
            <LogOut v-else :size="16" aria-hidden="true" />
            <span class="db-me__logout-text">{{ loggingOut ? 'Logging out…' : 'Log out' }}</span>
          </button>
        </div>
      </div>
    </header>

    <main class="db-content">
      <slot />

      <footer class="db-foot">
        <span>&copy; {{ currentYear }} FinConnect</span>
        <nav aria-label="Legal and help">
          <RouterLink to="/terms">Terms</RouterLink>
          <RouterLink to="/privacy">Privacy</RouterLink>
          <RouterLink to="/help">Help</RouterLink>
        </nav>
      </footer>
    </main>

    <nav v-if="customer" class="db-tabbar" aria-label="Quick actions">
      <button
        v-for="tab in TABS"
        :key="tab.id"
        type="button"
        :class="{ 'is-active': active === tab.id }"
        :aria-current="active === tab.id ? 'location' : undefined"
        @click="emit('navigate', tab.id)"
      >
        <component :is="tab.icon" :size="20" aria-hidden="true" />
        {{ tab.label }}
      </button>
      <RouterLink to="/profile" :class="{ 'is-active': active === 'profile' }">
        <UserRound :size="20" aria-hidden="true" />
        Profile
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.db {
  min-height: 100vh;
}

/* ---------- Top bar ---------- */

.db-top {
  position: sticky;
  top: 0;
  z-index: 5;
  border-bottom: 1px solid var(--fc-line);
  background: var(--fc-surface);
}

.db-top__bar {
  display: flex;
  align-items: center;
  gap: 28px;
  max-width: 1180px;
  height: 68px;
  margin: 0 auto;
  padding: 0 24px;
}

.db-logo {
  display: flex;
  flex: none;
  border-radius: 6px;
}

.db-nav {
  display: flex;
  gap: 4px;
}

.db-nav__item {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  color: var(--fc-ink-2);
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.db-nav__item:hover:not(:disabled) {
  color: var(--fc-ink);
  background: var(--fc-page);
}

.db-nav__item.is-active {
  color: var(--fc-blue-deep);
  background: var(--fc-blue-soft);
  font-weight: 600;
}

.db-me {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
  font-size: 14px;
  font-weight: 600;
}

.db-me__profile {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 14px 4px 4px;
  border-radius: 999px;
  color: var(--fc-ink);
  text-decoration: none;
}

.db-me__profile:hover {
  color: var(--fc-ink);
  background: var(--fc-page);
}

.db-me__profile.is-active {
  color: var(--fc-blue-deep);
  background: var(--fc-blue-soft);
}

.db-avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: var(--fc-gold-light);
  background: var(--fc-navy);
  font-family: var(--fc-display);
  font-size: 14px;
}

.db-nav__item:focus-visible,
.db-logo:focus-visible,
.db-me__profile:focus-visible,
.db-tabbar > :focus-visible,
.db-foot a:focus-visible {
  outline: 2px solid var(--fc-blue);
  outline-offset: 2px;
}

.db-content {
  display: flex;
  flex-direction: column;
  gap: 26px;
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px 24px 40px;
}

/* ---------- Footer ---------- */

.db-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  color: var(--fc-muted);
  font-size: 13px;
}

.db-foot nav {
  display: flex;
  gap: 18px;
}

.db-foot a {
  color: var(--fc-muted);
}

.db-foot a:hover {
  color: var(--fc-blue);
}

.db-tabbar {
  display: none;
}

@media (max-width: 860px) {
  .db-top__bar {
    gap: 16px;
  }

  .db-me__name {
    display: none;
  }

  .db-me__profile {
    padding: 4px;
  }
}

@media (max-width: 640px) {
  .db-top__bar {
    height: 60px;
    padding: 0 16px;
  }

  .db-nav,
  .db-me__logout-text {
    display: none;
  }

  .db-me__logout {
    width: 44px;
    padding: 0;
  }

  .db-content {
    gap: 20px;
    padding: 14px 14px calc(96px + env(safe-area-inset-bottom));
  }

  .db-tabbar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 6;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    padding-bottom: env(safe-area-inset-bottom);
    border-top: 1px solid var(--fc-line);
    background: var(--fc-surface);
  }

  .db-tabbar > * {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-height: 64px;
    border: 0;
    color: var(--fc-muted);
    background: transparent;
    font-size: 11px;
    font-weight: 600;
    text-decoration: none;
  }

  .db-tabbar > .is-active {
    color: var(--fc-blue);
  }
}
</style>
