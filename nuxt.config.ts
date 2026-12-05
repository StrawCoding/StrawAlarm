import tailwindcss from '@tailwindcss/vite'

// Runs before first paint: resolves the UI-only theme preference (localStorage `strawalarm.theme`)
// into <html data-theme>. Contains no alarm data. Failure falls back to light.
const themeBootstrap = `(function () {
  var root = document.documentElement;
  try {
    var stored = window.localStorage.getItem('strawalarm.theme');
    var pref = stored === 'light' || stored === 'dark' ? stored : 'system';
    var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
  } catch (error) {
    root.dataset.theme = 'light';
  }
})();`

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  app: {
    head: {
      title: 'StrawAlarm',
      htmlAttrs: { lang: 'zh-Hant' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#172018' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
      script: [{ tagPosition: 'head', innerHTML: themeBootstrap }],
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
      id: '/',
      name: 'StrawAlarm',
      short_name: 'StrawAlarm',
      description: 'StrawAlarm 預覽版：離線應用殼；鬧鐘管理尚未啟用，實際響鈴交由 iOS 原生時鐘。',
      lang: 'zh-Hant',
      display: 'standalone',
      orientation: 'any',
      start_url: '/',
      scope: '/',
      theme_color: '#172018',
      background_color: '#f4f2e8',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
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
