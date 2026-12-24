<script setup>
import { LENDER_GROUPS } from '@/config/lenders'

const files = import.meta.glob('@/assets/lenders/*.webp', { eager: true, query: '?url&no-inline', import: 'default' })
const logoUrls = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop().replace('.webp', ''), url]))
</script>

<template>
  <section id="lenders" class="ln" aria-labelledby="lenders-title">
    <h2 id="lenders-title">Where your loan could come from</h2>
    <p class="lp-lead">Banks and finance companies like these offer home and property loans. We help you find the one that suits your enquiry.</p>

    <div v-for="group in LENDER_GROUPS" :key="group.label" class="ln-group">
      <h3>{{ group.label }}</h3>
      <ul>
        <li v-for="lender in group.lenders" :key="lender.name">
          <img
            v-if="lender.logo"
            :src="logoUrls[lender.logo]"
            :alt="lender.name"
            :width="lender.width"
            :height="lender.height"
            loading="lazy"
            decoding="async"
          />
          <template v-else>{{ lender.name }}</template>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.ln-group {
  margin-top: 36px;
}

.ln-group h3 {
  margin-bottom: 14px;
  color: var(--fc-navy);
  font-family: var(--fc-display);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}

.ln-group ul {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* One box per lender, all the same size, with the logo in the middle. */
.ln-group li {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100px;
  padding: 12px 16px;
  border: 1.5px solid #9FB3D9;
  border-radius: 16px;
  color: var(--fc-navy-2);
  background: #FFFFFF;
  font-family: var(--fc-display);
  font-size: 18px;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
}

/* Seven finance companies: one full row, so none is left over. */
@media (min-width: 1161px) {
  .ln-group li:first-child:nth-last-child(7),
  .ln-group li:first-child:nth-last-child(7) ~ li {
    padding: 12px;
    font-size: 17px;
  }

  .ln-group ul:has(> li:first-child:nth-last-child(7)) {
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }
}

.ln-group img {
  max-width: 100%;
  height: auto;
}

@media (max-width: 1160px) {
  .ln-group ul {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .ln-group {
    margin-top: 26px;
  }

  .ln-group ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .ln-group li {
    height: 88px;
    padding: 10px 12px;
    font-size: 17px;
  }

  /* An odd one out fills the last row. */
  .ln-group li:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
}
</style>
