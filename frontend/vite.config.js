import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const adapter = String(process.env.VITE_API_ADAPTER ?? env.VITE_API_ADAPTER ?? 'express')
    .trim()
    .toLowerCase()
  const apiBaseUrl = String(process.env.VITE_API_BASE_URL ?? env.VITE_API_BASE_URL ?? '').trim()

  if (command === 'build' && adapter !== 'frappe' && !apiBaseUrl) {
    throw new Error(
      'VITE_API_BASE_URL is required for production builds when using the Express adapter. Set VITE_API_BASE_URL or use VITE_API_ADAPTER=frappe.'
    )
  }

  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [
      vue(),
      tailwindcss(),
    ],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      outDir: env.VITE_BUILD_OUT_DIR || 'dist',
      emptyOutDir: true,
      sourcemap: false,
    },
  }
})
