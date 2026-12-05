<template>
  <NuxtPwaManifest />
  <div class="mx-auto flex min-h-screen w-full max-w-5xl flex-col text-stone-950 dark:text-stone-100">
    <header class="safe-header flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 pb-4 dark:border-stone-700">
      <a class="flex min-h-11 items-center gap-3 rounded-lg font-semibold tracking-tight" href="/">
        <span class="grid size-10 place-items-center rounded-2xl bg-emerald-950 text-lg text-amber-100" aria-hidden="true">S</span>
        <span>StrawAlarm</span>
      </a>
      <div class="flex flex-wrap items-center gap-3">
        <span class="rounded-full border border-stone-300 px-3 py-1 text-xs font-medium text-stone-700 dark:border-stone-600 dark:text-stone-300">預覽版 · M0 驗證中</span>
        <div class="inline-flex items-center rounded-full border border-stone-300 bg-white p-1 dark:border-stone-600 dark:bg-stone-900" role="group" aria-labelledby="theme-label">
          <span id="theme-label" class="sr-only">外觀主題</span>
          <button
            v-for="option in themeOptions"
            :key="option.value"
            class="min-h-11 min-w-11 rounded-full px-3 text-sm font-medium transition-colors duration-150"
            :class="preference === option.value
              ? 'bg-emerald-900 text-amber-50 dark:bg-emerald-300 dark:text-emerald-950'
              : 'text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800'"
            type="button"
            :aria-pressed="preference === option.value ? 'true' : 'false'"
            @click="choose(option.value)"
          >{{ option.label }}</button>
        </div>
      </div>
    </header>

    <main class="safe-x flex flex-1 flex-col gap-10 py-10">
      <section class="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <div class="space-y-5">
          <p class="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-800 dark:text-emerald-300">Wake, on your terms</p>
          <h1 class="max-w-xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">鬧鐘由 iPhone 響起，<span class="text-emerald-800 dark:text-emerald-300">管理由你掌握。</span></h1>
          <p class="max-w-xl text-base leading-7 text-stone-700 dark:text-stone-300">StrawAlarm 採用離線優先的 PWA，並以 iOS Shortcuts 作為管理橋接。系統鬧鐘才負責真正響鈴；此預覽尚未啟用鬧鐘建立或修改功能。</p>
        </div>
        <div class="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100" role="status">
          <strong class="block text-base">安全驗證中</strong>
          <span>在 M0 完成捷徑與原生時鐘能力實測、並通過獨立審計前，StrawAlarm 不會建立、修改或刪除任何鬧鐘。</span>
        </div>
      </section>

      <section aria-labelledby="alarms-heading" class="rounded-3xl border border-stone-300 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-700 dark:bg-stone-900">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="alarms-heading" class="text-xl font-semibold tracking-tight">我的鬧鐘</h2>
            <p class="mt-1 text-sm text-stone-700 dark:text-stone-400">此階段尚未連接原生鬧鐘。</p>
          </div>
          <button class="min-h-11 cursor-not-allowed rounded-full bg-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300" type="button" disabled aria-describedby="disabled-reason">尚未啟用</button>
        </div>
        <p id="disabled-reason" tabindex="0" class="mt-8 rounded-2xl bg-stone-50 px-5 py-8 text-center text-sm leading-6 text-stone-700 dark:bg-stone-950 dark:text-stone-300">完成 iPhone 實機驗證後，這裡才會顯示並管理由 StrawAlarm 明確擁有的鬧鐘。</p>
      </section>
    </main>

    <footer class="safe-x flex flex-col gap-2 border-t border-stone-300 pt-5 text-xs leading-5 text-stone-700 sm:flex-row sm:justify-between dark:border-stone-700 dark:text-stone-400">
      <span>離線殼層（預覽）· 尚無本機鬧鐘資料 · 響鈴將由原生時鐘負責（尚未連接）</span>
      <span>Web Push、背景計時器與 Service Worker 不用於鬧鐘排程。</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

type ThemePreference = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'strawalarm.theme'
const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: '系統' },
  { value: 'light', label: '淺色' },
  { value: 'dark', label: '深色' },
]

const preference = ref<ThemePreference>('system')
let systemQuery: MediaQueryList | null = null

function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

function applyTheme() {
  const dark = preference.value === 'dark' || (preference.value === 'system' && systemQuery?.matches === true)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

function choose(value: ThemePreference) {
  preference.value = value
  try {
    window.localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Storage unavailable (private mode): keep the in-memory choice for this page only.
  }
  applyTheme()
}

function onSystemThemeChange() {
  if (preference.value === 'system') applyTheme()
}

onMounted(() => {
  systemQuery = window.matchMedia('(prefers-color-scheme: dark)')
  systemQuery.addEventListener('change', onSystemThemeChange)
  preference.value = readStoredPreference()
  applyTheme()
})

onBeforeUnmount(() => {
  systemQuery?.removeEventListener('change', onSystemThemeChange)
})
</script>
