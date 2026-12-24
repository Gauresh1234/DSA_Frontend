<script setup>
import { REVIEWS } from '@/config/landingReviews'

/*
 * Two copies of the list slide left by one copy's width, so the loop has no
 * visible join. It pauses while a visitor hovers to read.
 */
</script>

<template>
  <section id="reviews" aria-labelledby="reviews-title">
    <h2 id="reviews-title">What customers say</h2>

    <div class="rs-window">
      <div class="rs-track">
        <ul v-for="copy in 2" :key="copy" :aria-hidden="copy === 2 ? 'true' : undefined">
          <li v-for="review in REVIEWS" :key="review.text">
            <figure>
              <div class="rs-top">
                <span class="rs-date">{{ review.date }}</span>
                <span v-if="review.isSample" class="rs-sample">Sample review</span>
              </div>
              <blockquote>{{ review.text }}</blockquote>
              <figcaption><strong>{{ review.name }}</strong> {{ review.detail }}</figcaption>
            </figure>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Runs to both edges of the screen. */
.rs-window {
  width: 100vw;
  margin: 36px 0 0 calc(50% - 50vw);
  overflow: hidden;
}

.rs-track {
  display: flex;
  width: max-content;
  animation: rs-slide 55s linear infinite;
}

.rs-window:hover .rs-track {
  animation-play-state: paused;
}

@keyframes rs-slide {
  to {
    transform: translateX(-50%);
  }
}

.rs-track ul {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rs-track li {
  width: min(380px, 82vw);
  padding-right: 18px;
}

.rs-track figure {
  display: flex;
  flex-direction: column;
  height: 100%;
  margin: 0;
  padding: 26px;
  border-radius: 16px;
  background: var(--fc-surface);
}

.rs-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.rs-date {
  color: var(--fc-ink-2);
  font-size: 14px;
  font-weight: 500;
}

.rs-sample {
  padding: 3px 10px;
  border-radius: 7px;
  color: var(--fc-amber-ink);
  background: var(--fc-amber-soft);
  font-size: 13px;
  font-weight: 600;
}

.rs-track blockquote {
  margin: 0 0 22px;
  font-size: 18px;
  line-height: 1.5;
}

.rs-track figcaption {
  margin-top: auto;
  color: var(--fc-muted);
  font-size: 14px;
}

.rs-track figcaption strong {
  display: block;
  color: var(--fc-ink);
  font-size: 15px;
}

/* Without motion the row is scrolled by hand and needs only one copy. */
@media (prefers-reduced-motion: reduce) {
  .rs-window {
    overflow-x: auto;
  }

  .rs-track {
    animation: none;
  }

  .rs-track ul[aria-hidden] {
    display: none;
  }
}
</style>
