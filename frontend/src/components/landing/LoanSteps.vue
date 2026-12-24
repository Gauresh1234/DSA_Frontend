<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { FileCheck, SearchCheck, ThumbsUp, UserRound } from '@lucide/vue'

const STEPS = [
  { icon: UserRound, title: 'Send your enquiry', text: 'Loan type, amount, city and how you earn.' },
  { icon: FileCheck, title: 'Verify documents', text: 'We tell you which papers to send and check them.' },
  { icon: SearchCheck, title: 'Check eligibility', text: 'We look for a lender that suits you.' },
  { icon: ThumbsUp, title: 'Get approval', text: 'The lender confirms your amount and rate.' },
]

/*
 * The steps fill from left to right, and each one ticks its own line on the
 * clipboard. After the last, the lights come on in the house, it rests, and
 * starts again. With reduced motion everything simply stays complete.
 */
const REST = 2
const done = ref(STEPS.length)
let timer

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  timer = window.setInterval(() => {
    done.value = (done.value + 1) % (STEPS.length + REST)
  }, 1500)
})

onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <section id="how" aria-labelledby="how-title">
    <div class="ls">
      <svg class="ls-hill" viewBox="0 0 1144 150" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 96C190 34 370 40 590 88S960 140 1144 62V150H0Z" fill="#C9DBFB" />
      </svg>

      <div class="ls-main">
        <h2 id="how-title">Four simple steps to your home loan</h2>
        <p class="lp-lead">Send one enquiry and we guide it the rest of the way.</p>

        <ol>
          <li v-for="(step, index) in STEPS" :key="step.title" :class="{ 'is-done': index < done }">
            <span class="ls-disc"><component :is="step.icon" :size="34" :stroke-width="2" aria-hidden="true" /></span>
            <div>
              <h3>{{ index + 1 }}. {{ step.title }}</h3>
              <p>{{ step.text }}</p>
            </div>
            <svg v-if="index < STEPS.length - 1" class="ls-arrow" viewBox="0 0 28 16" aria-hidden="true">
              <path d="M2 8h23M18 2l7 6-7 6" />
            </svg>
          </li>
        </ol>

        <RouterLink to="/enquiries/new" class="fc-btn">Start an enquiry</RouterLink>
      </div>

      <svg class="ls-art" :class="{ 'is-lit': done >= STEPS.length }" viewBox="0 0 420 392" aria-hidden="true">
        <defs>
          <linearGradient id="ls-board" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#2F62E6" /><stop offset="1" stop-color="#12327F" /></linearGradient>
          <linearGradient id="ls-paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFFFFF" /><stop offset="1" stop-color="#E6EEFD" /></linearGradient>
          <linearGradient id="ls-clip" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#F9E19A" /><stop offset="1" stop-color="#D9A323" /></linearGradient>
          <linearGradient id="ls-wall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#FFFFFF" /><stop offset="1" stop-color="#EDF1FA" /></linearGradient>
          <linearGradient id="ls-side" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#C6D3EE" /><stop offset="1" stop-color="#DCE5F7" /></linearGradient>
          <linearGradient id="ls-roof" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1D3F86" /><stop offset="1" stop-color="#0B2352" /></linearGradient>
          <radialGradient id="ls-bush" cx=".35" cy=".25" r=".9"><stop stop-color="#6CC08F" /><stop offset="1" stop-color="#22694A" /></radialGradient>
          <linearGradient id="ls-lawn" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#63B687" /><stop offset="1" stop-color="#2F7D5B" /></linearGradient>
        </defs>

        <ellipse cx="216" cy="362" rx="200" ry="25" fill="#1F5C42" />
        <ellipse cx="216" cy="355" rx="200" ry="25" fill="url(#ls-lawn)" />

        <g transform="rotate(-5 180 200)">
          <rect x="83" y="43" width="216" height="304" rx="22" fill="#0B2352" />
          <rect x="74" y="38" width="216" height="304" rx="22" fill="url(#ls-board)" />
          <rect x="91" y="63" width="182" height="262" rx="9" fill="url(#ls-paper)" />
          <circle cx="182" cy="27" r="13" fill="none" stroke="url(#ls-clip)" stroke-width="8" />
          <rect x="136" y="32" width="92" height="36" rx="11" fill="url(#ls-clip)" />
          <rect x="146" y="38" width="72" height="5" rx="2.5" fill="#FFF6D6" opacity=".8" />
          <g v-for="(step, index) in STEPS" :key="step.title" class="ls-row" :class="{ 'is-done': index < done }" :transform="`translate(108 ${90 + index * 56})`">
            <rect class="ls-box" width="32" height="32" rx="8" />
            <path class="ls-tick" d="M8 17l6 6 11-13" pathLength="1" />
            <rect x="46" y="5" width="102" height="8" rx="4" fill="#A9C0EE" />
            <rect x="46" y="20" :width="index % 2 ? 62 : 78" height="8" rx="4" fill="#D3DFF7" />
          </g>
        </g>

        <g fill="url(#ls-bush)">
          <circle cx="52" cy="340" r="25" /><circle cx="86" cy="346" r="20" /><circle cx="26" cy="350" r="16" />
          <circle cx="396" cy="342" r="19" />
        </g>

        <ellipse cx="312" cy="362" rx="92" ry="9" fill="#174A35" opacity=".45" />
        <path d="M356 214v-34h20v40z" fill="#C6D3EE" /><path d="M352 176h28v9h-28z" fill="#0B2352" />
        <path d="M220 362v-92l54-50 54 50v92z" fill="url(#ls-wall)" />
        <path d="M328 362v-92l66-9v90z" fill="url(#ls-side)" />
        <path d="M274 208l74-10 58 62-70 12z" fill="url(#ls-roof)" />
        <path d="M212 273l62-60 62 60" fill="none" stroke="#0B2352" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
        <circle class="ls-glass" cx="274" cy="258" r="11" stroke="#fff" stroke-width="4" />
        <path d="M274 248v20M264 258h20" stroke="#fff" stroke-width="2.5" />
        <path d="M282 362v-56h30v56z" fill="#1D4ED8" /><path d="M288 313h18v18h-18z" fill="#6E93F2" /><circle cx="306" cy="339" r="2.6" fill="#F5D477" />
        <path d="M276 362h42v7h-42z" fill="#D5DEEF" />
        <path class="ls-glass" d="M233 302h34v32h-34z" stroke="#fff" stroke-width="4" />
        <path d="M250 302v32M233 318h34" stroke="#fff" stroke-width="3" />
        <path class="ls-glass" d="M345 296l34-4v32l-34 4z" stroke="#fff" stroke-width="4" />
        <path d="M362 294v32M345 312l34-4" stroke="#fff" stroke-width="3" />
        <g fill="url(#ls-bush)"><circle cx="226" cy="358" r="13" /><circle cx="246" cy="361" r="11" /><circle cx="350" cy="360" r="12" /><circle cx="372" cy="358" r="14" /></g>
      </svg>
    </div>
  </section>
</template>

<style scoped>
.ls {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 376px;
  align-items: end;
  gap: 28px;
  overflow: hidden;
  padding: 56px 40px 0 48px;
  border-radius: 28px;
  background: linear-gradient(115deg, #F1F6FF 0%, #E2ECFF 60%, #CFE0FF 100%);
}

.ls-hill {
  position: absolute;
  inset: auto 0 0;
  width: 100%;
  height: 130px;
}

.ls-main {
  position: relative;
  padding-bottom: 48px;
  text-align: center;
}

.ls-main .lp-lead {
  margin-inline: auto;
}

.ls .fc-btn {
  border-radius: 12px;
}

.ls ol {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
  margin: 40px 0 36px;
  padding: 0;
  list-style: none;
}

.ls li {
  position: relative;
}

.ls-disc {
  display: grid;
  place-items: center;
  width: 84px;
  height: 84px;
  margin: 0 auto 18px;
  border-radius: 50%;
  color: var(--fc-blue);
  background: #FFFFFF;
  box-shadow: 0 10px 22px rgb(29 78 216 / 16%);
  transition: color 0.5s, background-color 0.5s;
}

.is-done .ls-disc {
  color: #FFFFFF;
  background: var(--fc-blue);
}

.ls-disc :deep(svg) {
  fill: currentColor;
  fill-opacity: 0.18;
}

.ls-arrow {
  position: absolute;
  top: 34px;
  left: calc(100% + 10px - 14px);
  width: 28px;
  height: 16px;
  fill: none;
  stroke: #9DB6EC;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: stroke 0.5s;
}

.is-done .ls-arrow {
  stroke: var(--fc-blue);
}

.ls h3 {
  color: var(--fc-navy);
  font-family: var(--fc-display);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
  text-wrap: balance;
}

.ls li p {
  margin-top: 6px;
  color: var(--fc-ink-2);
  font-size: 15px;
  line-height: 1.45;
  text-wrap: balance;
}

.ls-art {
  position: relative;
  display: block;
  width: 100%;
  margin-bottom: 26px;
}

.ls-box {
  fill: #FFFFFF;
  stroke: #A9C0EE;
  stroke-width: 2.5;
  transition: fill 0.4s, stroke 0.4s;
}

.ls-tick {
  fill: none;
  stroke: #FFFFFF;
  stroke-width: 4.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  opacity: 0;
  transition: stroke-dashoffset 0.5s 0.15s, opacity 0.1s 0.15s;
}

.ls-row.is-done .ls-box {
  fill: var(--fc-green);
  stroke: var(--fc-green);
}

.ls-row.is-done .ls-tick {
  stroke-dashoffset: 0;
  opacity: 1;
}

.ls-glass {
  fill: #8FA9DC;
  transition: fill 0.7s 0.4s;
}

.is-lit .ls-glass {
  fill: #F7CF5B;
}

@media (max-width: 1080px) {
  .ls {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding: 48px 28px 0;
  }

  .ls-main {
    padding-bottom: 28px;
  }

  .ls-art {
    max-width: 320px;
    margin-inline: auto;
  }
}

/* One step under the other, with the arrow pointing down to the next. */
@media (max-width: 680px) {
  .ls {
    padding: 36px 20px 0;
    border-radius: 22px;
  }

  .ls-main,
  .ls-main .lp-lead {
    text-align: left;
  }

  .ls ol {
    grid-template-columns: minmax(0, 1fr);
    gap: 38px;
    margin: 30px 0 32px;
  }

  .ls li {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    align-items: center;
    gap: 16px;
  }

  .ls-disc {
    width: 64px;
    height: 64px;
    margin: 0;
  }

  .ls-disc :deep(svg) {
    width: 28px;
    height: 28px;
  }

  .ls li p {
    margin-top: 3px;
  }

  .ls-arrow {
    top: calc(100% + 11px);
    left: 18px;
    transform: rotate(90deg);
  }

  .ls-art {
    max-width: 270px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ls * {
    transition: none;
  }
}
</style>
