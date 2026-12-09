<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import FinConnectLogo from './FinConnectLogo.vue'
import { loanProducts } from '@/data/loanProducts'

/*
 * Brand visual: FinConnect at the centre, connected to colour-coded
 * loan categories. Pulses travel along the connections, the highlight
 * cycles on its own, and hovering / focusing a node selects it.
 */

const ORBIT_RADIUS = 37 // percent of the square stage

const nodes = loanProducts.map((product, index) => {
  const angle = ((-90 + (index * 360) / loanProducts.length) * Math.PI) / 180

  return {
    ...product,
    x: 50 + ORBIT_RADIUS * Math.cos(angle),
    y: 50 + ORBIT_RADIUS * Math.sin(angle),
  }
})

const activeIndex = ref(0)
const paused = ref(false)
const active = computed(() => nodes[activeIndex.value])

let timer = null

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function startCycle() {
  if (prefersReducedMotion()) return

  timer = setInterval(() => {
    if (!paused.value) {
      activeIndex.value = (activeIndex.value + 1) % nodes.length
    }
  }, 2800)
}

function select(index) {
  activeIndex.value = index
  paused.value = true
}

function release() {
  paused.value = false
}

onMounted(startCycle)
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="net">
    <div class="net__stage">
      <svg class="net__lines" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" :r="ORBIT_RADIUS" class="net__orbit" />
        <circle cx="50" cy="50" r="21" class="net__orbit net__orbit--inner" />

        <g v-for="(node, index) in nodes" :key="node.key" :style="{ '--c': node.color }">
          <line
            x1="50"
            y1="50"
            :x2="node.x"
            :y2="node.y"
            class="net__line"
            :class="{ 'is-active': index === activeIndex }"
          />
          <line
            x1="50"
            y1="50"
            :x2="node.x"
            :y2="node.y"
            pathLength="100"
            class="net__pulse"
            :style="{ animationDelay: `${index * 0.45}s` }"
          />
        </g>
      </svg>

      <div class="net__hub">
        <span class="net__hub-ring" aria-hidden="true"></span>
        <span class="net__hub-logo">
          <FinConnectLogo variant="icon" :height="62" />
        </span>
      </div>

      <button
        v-for="(node, index) in nodes"
        :key="node.key"
        type="button"
        class="net__node"
        :class="{ 'is-active': index === activeIndex }"
        :style="{ left: `${node.x}%`, top: `${node.y}%`, '--c': node.color }"
        :aria-pressed="index === activeIndex"
        :aria-label="node.name"
        @mouseenter="select(index)"
        @mouseleave="release"
        @focus="select(index)"
        @blur="release"
        @click="select(index)"
      >
        <span class="net__node-inner" :style="{ animationDelay: `${index * -1.1}s` }">
          <span class="net__node-icon">
            <component :is="node.icon" :size="20" aria-hidden="true" />
          </span>
          <span class="net__node-label">{{ node.short }}</span>
        </span>
      </button>
    </div>

    <div class="net__card" aria-live="polite">
      <Transition name="net-swap" mode="out-in">
        <div :key="active.key" class="net__card-body">
          <span class="net__card-icon" :style="{ background: active.color }">
            <component :is="active.icon" :size="18" aria-hidden="true" />
          </span>
          <div>
            <strong>{{ active.name }}</strong>
            <p>{{ active.description }}</p>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.net {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  width: 100%;
}

.net__stage {
  position: relative;
  width: min(100%, 380px, 40vh);
  aspect-ratio: 1;
}

.net__lines {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.net__orbit {
  fill: none;
  stroke: rgba(255, 255, 255, 0.12);
  stroke-width: 1;
  stroke-dasharray: 2 3;
  vector-effect: non-scaling-stroke;
  transform-origin: 50% 50%;
  animation: net-rotate 60s linear infinite;
}

.net__orbit--inner {
  stroke: rgba(245, 212, 119, 0.22);
  animation-direction: reverse;
  animation-duration: 40s;
}

.net__line {
  stroke: color-mix(in srgb, var(--c) 35%, transparent);
  stroke-width: 1.25;
  vector-effect: non-scaling-stroke;
  transition: stroke 0.3s ease, stroke-width 0.3s ease;
}

.net__line.is-active {
  stroke: var(--c);
  stroke-width: 2;
}

.net__pulse {
  stroke: var(--c);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 7 93;
  vector-effect: non-scaling-stroke;
  filter: drop-shadow(0 0 3px var(--c));
  animation: net-flow 2.7s linear infinite;
}

/* ---------- Hub ---------- */

.net__hub {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(245, 212, 119, 0.18), transparent 70%);
  transform: translate(-50%, -50%);
}

.net__hub-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(from 0deg, #F5D477, #EE6A45, #7A5AF8, #2F6FEB, #0E9F77, #F5D477);
  mask: radial-gradient(circle, transparent 44px, #000 45px);
  animation: net-rotate 8s linear infinite;
}

.net__hub-logo {
  display: block;
  overflow: hidden;
  border-radius: 18px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
}

/* ---------- Nodes ---------- */

.net__node {
  position: absolute;
  padding: 0;
  border: 0;
  background: none;
  transform: translate(-50%, -50%);
}

.net__node:focus-visible {
  outline: none;
}

.net__node:focus-visible .net__node-icon {
  outline: 2px solid #FFFFFF;
  outline-offset: 3px;
}

.net__node-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  animation: fc-float 6s ease-in-out infinite;
}

.net__node-icon {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  border: 1px solid color-mix(in srgb, var(--c) 55%, transparent);
  border-radius: 16px;
  color: color-mix(in srgb, var(--c) 55%, #FFFFFF);
  background: rgba(8, 26, 61, 0.85);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
  transition: transform 0.25s ease, background-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease;
}

.net__node-label {
  color: #B7C5DD;
  font-size: 11.5px;
  font-weight: 700;
  transition: color 0.25s ease;
}

.net__node.is-active .net__node-icon {
  color: #FFFFFF;
  background: var(--c);
  box-shadow:
    0 0 0 6px color-mix(in srgb, var(--c) 22%, transparent),
    0 12px 28px color-mix(in srgb, var(--c) 45%, transparent);
  transform: scale(1.12);
}

.net__node.is-active .net__node-label {
  color: #FFFFFF;
}

/* ---------- Detail card ---------- */

.net__card {
  width: min(100%, 420px);
  min-height: 78px;
  padding: 14px 16px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(8px);
}

.net__card-body {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.net__card-icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 11px;
  color: #FFFFFF;
}

.net__card strong {
  display: block;
  color: #FFFFFF;
  font-size: 14.5px;
  font-weight: 700;
}

.net__card p {
  margin: 3px 0 0;
  color: #AFC0DA;
  font-size: 13px;
  line-height: 1.5;
}

.net-swap-enter-active,
.net-swap-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.net-swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.net-swap-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@keyframes net-rotate {
  to { transform: rotate(360deg); }
}

@keyframes net-flow {
  from { stroke-dashoffset: 7; }
  to { stroke-dashoffset: -100; }
}

@media (prefers-reduced-motion: reduce) {
  .net__orbit,
  .net__hub-ring,
  .net__pulse,
  .net__node-inner {
    animation: none;
  }

  .net__pulse {
    display: none;
  }

  .net-swap-enter-active,
  .net-swap-leave-active,
  .net__node-icon,
  .net__line {
    transition: none;
  }
}
</style>
