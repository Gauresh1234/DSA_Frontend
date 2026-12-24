import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  const adapter = String(
    process.env.VITE_API_ADAPTER ?? env.VITE_API_ADAPTER ?? 'frappe'
  ).trim().toLowerCase()

  const isExpress = adapter === 'express'

  const proxyTarget = isExpress
    ? 'http://127.0.0.1:5000'
    : String(
        process.env.VITE_DEV_FRAPPE_URL ??
        env.VITE_DEV_FRAPPE_URL ??
        'http://127.0.0.1:8001'
      ).trim()

  const frappeSite = String(
    process.env.VITE_DEV_FRAPPE_SITE ??
    env.VITE_DEV_FRAPPE_SITE ??
    'dsaloan.local'
  ).trim()

  return {
    base: env.VITE_BASE_PATH || '/',

    server: {
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: isExpress,
          ...(isExpress
            ? {}
            : {
                headers: { Host: frappeSite },
                configure(proxy) {
                  proxy.on('proxyReq', proxyReq => {
                    proxyReq.setHeader('Host', frappeSite)
                  })
                },
              }),
        },
      },
    },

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
