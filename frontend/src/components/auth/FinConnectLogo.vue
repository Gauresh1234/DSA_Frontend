<script setup>
import { computed } from 'vue'
import logoSheet from '@/assets/finconnect-logo.png'

/*
 * finconnect-logo.png is a brand sheet that contains several logo
 * versions. This component crops the one we need with CSS so no
 * new image files are required.
 *
 *  - light: full-colour logo for white / light backgrounds
 *  - dark:  white-and-gold logo for navy backgrounds
 *  - icon:  square app icon (navy tile with the gold "F" mark)
 */
const props = defineProps({
  variant: {
    type: String,
    default: 'light',
    validator: value => ['light', 'dark', 'icon'].includes(value),
  },
  height: {
    type: Number,
    default: 40,
  },
})

const SHEET = { width: 1536, height: 1024 }

const CROPS = {
  light: { x: 70, y: 200, width: 1383, height: 392 },
  dark: { x: 150, y: 755, width: 796, height: 228 },
  icon: { x: 1179, y: 752, width: 236, height: 236 },
}

const logoStyle = computed(() => {
  const crop = CROPS[props.variant]

  return {
    // Explicit width keeps the crop correct even when the logo is a
    // stretched flex item.
    width: `${(props.height * crop.width) / crop.height}px`,
    height: `${props.height}px`,
    backgroundImage: `url(${logoSheet})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${(SHEET.width / crop.width) * 100}% auto`,
    backgroundPosition: `${(crop.x / (SHEET.width - crop.width)) * 100}% ${(crop.y / (SHEET.height - crop.height)) * 100}%`,
  }
})
</script>

<template>
  <span class="fc-logo" role="img" aria-label="FinConnect" :style="logoStyle"></span>
</template>

<style scoped>
.fc-logo {
  display: block;
  flex-shrink: 0;
  align-self: flex-start;
}
</style>
