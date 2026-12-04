import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  app: {
    head: {
      title: 'StrawAlarm',
      htmlAttrs: { lang: 'zh-Hant' },
      meta: [{ name: 'theme-color', content: '#172018' }],
    },
  },
  devtools: { enabled: true },
  modules: ['@pinia/nuxt', '@vite-pwa/nuxt'],
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },
  pwa: {
    registerType: 'prompt',
    injectRegister: 'script',
    manifest: {
      name: 'StrawAlarm',
      short_name: 'StrawAlarm',
      description: '離線優先的 iOS 鬧鐘管理介面；實際響鈴交由 iOS 原生時鐘。',
      lang: 'zh-Hant',
      display: 'standalone',
      start_url: '/',
      theme_color: '#172018',
      background_color: '#f4f2e8',
      icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
    },
    generateSW: {
      globPatterns: ['**/*.{js,css,ico,png,svg,webp,woff2}', 'index.html'],
      globIgnores: ['200.html', '404.html'],
      navigateFallback: '/',
      cleanupOutdatedCaches: true,
      // Nuxt's static payload is precached without its build-only `_b` query.
      // Ignore only that documented cache-busting parameter during lookup.
      ignoreURLParametersMatching: [/^_b$/],
    },
    devOptions: { enabled: false },
  },
  typescript: { strict: true, typeCheck: true },
})
