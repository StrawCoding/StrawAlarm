<template>
  <NuxtPwaManifest />
  <main class="min-h-screen px-5 py-10 text-stone-950 sm:px-8">
    <div class="mx-auto flex w-full max-w-5xl flex-col gap-10">
      <header class="flex items-center justify-between border-b border-stone-300 pb-5">
        <a class="flex items-center gap-3 font-semibold tracking-tight" href="/" aria-label="StrawAlarm 首頁">
          <span class="grid size-10 place-items-center rounded-2xl bg-emerald-950 text-lg text-amber-100" aria-hidden="true">S</span>
          <span>StrawAlarm</span>
        </a>
        <span class="rounded-full border border-stone-300 px-3 py-1 text-xs font-medium text-stone-600">預覽版 · M0 驗證中</span>
      </header>

      <section class="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <div class="space-y-5">
          <p class="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-800">Wake, on your terms</p>
          <h1 class="max-w-xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">鬧鐘由 iPhone 響起，<span class="text-emerald-800">管理由你掌握。</span></h1>
          <p class="max-w-xl text-base leading-7 text-stone-600">StrawAlarm 採用離線優先的 PWA，並以 iOS Shortcuts 作為管理橋接。系統鬧鐘才負責真正響鈴；此預覽尚未啟用鬧鐘建立或修改功能。</p>
        </div>
        <aside class="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-950" role="status">
          <strong class="block text-base">安全驗證中</strong>
          <span>在 M0 完成捷徑與原生時鐘能力實測、並通過獨立審計前，StrawAlarm 不會建立、修改或刪除任何鬧鐘。</span>
        </aside>
      </section>

      <section aria-labelledby="alarms-heading" class="rounded-3xl border border-stone-300 bg-white p-6 shadow-sm sm:p-8">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="alarms-heading" class="text-xl font-semibold tracking-tight">我的鬧鐘</h2>
            <p class="mt-1 text-sm text-stone-500">此階段尚未連接原生鬧鐘。</p>
          </div>
          <button class="cursor-not-allowed rounded-full bg-stone-200 px-4 py-2 text-sm font-semibold text-stone-500" type="button" disabled aria-describedby="disabled-reason">尚未啟用</button>
        </div>
        <p id="disabled-reason" class="mt-8 rounded-2xl bg-stone-50 px-5 py-8 text-center text-sm leading-6 text-stone-500">完成 iPhone 實機驗證後，這裡才會顯示並管理由 StrawAlarm 明確擁有的鬧鐘。</p>
      </section>

      <footer class="flex flex-col gap-2 border-t border-stone-300 pt-5 text-xs leading-5 text-stone-500 sm:flex-row sm:justify-between">
        <span>離線優先 · 本機資料 · 原生時鐘響鈴</span>
        <span>Web Push、背景計時器與 Service Worker 不用於鬧鐘排程。</span>
      </footer>
    </div>
  </main>
</template>
