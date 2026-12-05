// R2 PWA shell / installability acceptance (Chromium via Playwright, built output only).
// Run after `npm run build`: node tests/pwa-shell.mjs   (env: PWA_TEST_OUTPUT_DIR, PWA_TEST_PORT, PWA_EXPECT_PAYLOAD, PWA_EVIDENCE_DIR)
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium, devices } from '@playwright/test'
import {
  attachErrorListeners,
  createErrorSink,
  createRecorder,
  ensureDir,
  hasAnyError,
  readPngHeader,
  startStaticServer,
} from './support/harness.mjs'

const outputDir = resolve(process.env.PWA_TEST_OUTPUT_DIR ?? '.output/public')
const port = Number(process.env.PWA_SHELL_PORT ?? 4182)
const expectPayload = process.env.PWA_EXPECT_PAYLOAD !== 'false'
const evidenceDir = await ensureDir(resolve(process.env.PWA_EVIDENCE_DIR ?? '.output/test-evidence'))
const BACKGROUND_RGB = [0x17, 0x20, 0x18] // #172018 (icon background, matches theme-color)
const DISABLED_REASON = '完成 iPhone 實機驗證後，這裡才會顯示並管理由 StrawAlarm 明確擁有的鬧鐘。'
const EXPECTED_ICONS = [
  { file: 'icon-192.png', size: 192, purpose: 'any' },
  { file: 'icon-512.png', size: 512, purpose: 'any' },
  { file: 'icon-maskable-512.png', size: 512, purpose: 'maskable' },
]

const recorder = createRecorder()
const allErrors = createErrorSink()
const evidence = { icons: [], manifest: null, install: {}, serviceWorker: {}, offline: {}, pixel7: {} }
let server
let browser

// Runs in the page: samples RGB of an image via canvas (same origin, no CORS).
function sampleImage(url) {
  return new Promise((resolveSample, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const { data, width, height } = { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height }
      const pixel = (x, y) => {
        const i = (y * width + x) * 4
        return [data[i], data[i + 1], data[i + 2], data[i + 3]]
      }
      const band = Math.round(width * 0.1)
      let borderMismatches = 0
      let borderSamples = 0
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const inOuterBand = x < band || x >= width - band || y < band || y >= height - band
          if (!inOuterBand) continue
          borderSamples += 1
          const [r, g, b, a] = pixel(x, y)
          if (r !== 0x17 || g !== 0x20 || b !== 0x18 || a !== 255) borderMismatches += 1
        }
      }
      let centreDifferent = 0
      for (let y = Math.round(height * 0.3); y < Math.round(height * 0.7); y += 1) {
        for (let x = Math.round(width * 0.3); x < Math.round(width * 0.7); x += 1) {
          const [r, g, b] = pixel(x, y)
          if (r !== 0x17 || g !== 0x20 || b !== 0x18) centreDifferent += 1
        }
      }
      let minAlpha = 255
      for (let i = 3; i < data.length; i += 4) minAlpha = Math.min(minAlpha, data[i])
      resolveSample({ width, height, borderSamples, borderMismatches, centreDifferent, minAlpha })
    }
    img.onerror = () => reject(new Error(`image failed to load: ${url}`))
    img.src = url
  })
}

async function openShellPage(context, errors) {
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('ServiceWorker.enable')
  attachErrorListeners(page, cdp, errors)
  await page.addInitScript(() => {
    window.__installPromptFired = false
    window.addEventListener('beforeinstallprompt', () => { window.__installPromptFired = true })
  })
  return { page, cdp }
}

async function expectShell(page) {
  assert.equal(await page.title(), 'StrawAlarm')
  assert.equal(await page.locator('main').count(), 1)
  assert.equal(await page.locator('h1').innerText(), '鬧鐘由 iPhone 響起，管理由你掌握。')
  assert.ok(await page.getByText('安全驗證中', { exact: true }).isVisible())
  assert.ok(await page.getByText(/不會建立、修改或刪除任何鬧鐘/).isVisible())
  assert.equal(await page.getByRole('button', { name: '尚未啟用' }).isDisabled(), true)
}

try {
  server = await startStaticServer({ root: outputDir, port })
  browser = await chromium.launch({ headless: true })

  // G. Manifest contents from build output.
  const manifest = await recorder.step('G manifest fields from build output', async () => {
    const raw = await readFile(join(outputDir, 'manifest.webmanifest'), 'utf8')
    const data = JSON.parse(raw)
    assert.equal(data.name, 'StrawAlarm')
    assert.equal(data.short_name, 'StrawAlarm')
    assert.equal(data.start_url, '/')
    assert.equal(data.scope, '/')
    assert.equal(data.id, '/')
    assert.equal(data.display, 'standalone')
    assert.equal(data.lang, 'zh-Hant')
    assert.equal(data.orientation, 'any')
    assert.match(data.theme_color, /^#[0-9a-f]{6}$/i)
    assert.match(data.background_color, /^#[0-9a-f]{6}$/i)
    return data
  })
  evidence.manifest = manifest

  // F. Icons: URLs 200 from built output, PNG header, purposes, maskable safe zone.
  await recorder.step('F icons listed in manifest with purposes any/maskable at 192/512', async () => {
    const sized = manifest.icons.map((icon) => ({ src: icon.src, sizes: icon.sizes, type: icon.type, purpose: icon.purpose }))
    for (const expected of EXPECTED_ICONS) {
      const match = sized.find((icon) => icon.src === `/${expected.file}`)
      assert.ok(match, `manifest lists ${expected.file}`)
      assert.equal(match.sizes, `${expected.size}x${expected.size}`)
      assert.equal(match.type, 'image/png')
      assert.equal(match.purpose, expected.purpose, `${expected.file} purpose`)
    }
    return sized
  })

  await recorder.step('F icon URLs return 200 from .output/public and PNG headers match (RGB, no alpha)', async () => {
    const urls = [
      ...EXPECTED_ICONS.map((icon) => ({ url: `/${icon.file}`, file: icon.file, size: icon.size })),
      { url: '/apple-touch-icon.png', file: 'apple-touch-icon.png', size: 180 },
      { url: '/icon.svg', file: 'icon.svg' },
      { url: '/favicon.ico', file: 'favicon.ico' },
    ]
    const rows = []
    for (const item of urls) {
      const response = await fetch(`${server.origin}${item.url}`)
      assert.equal(response.status, 200, `${item.url} HTTP status`)
      const body = Buffer.from(await response.arrayBuffer())
      const fileInfo = await stat(join(outputDir, item.file))
      assert.equal(fileInfo.size, body.length, `${item.url} served bytes equal build file`)
      const row = { url: item.url, status: response.status, contentType: response.headers.get('content-type'), bytes: body.length }
      if (item.file.endsWith('.png')) {
        const header = readPngHeader(body)
        assert.equal(header.width, item.size, `${item.url} width`)
        assert.equal(header.height, item.size, `${item.url} height`)
        assert.equal(header.bitDepth, 8)
        assert.equal(header.colorType, 2, `${item.url} must be RGB (colour type 2)`)
        assert.equal(header.hasAlphaChannel, false, `${item.url} must have no alpha channel`)
        assert.equal(header.hasTransparencyChunk, false, `${item.url} must have no tRNS transparency`)
        row.png = { width: header.width, height: header.height, colorType: header.colorType, alpha: false }
      }
      rows.push(row)
    }
    evidence.icons = rows
    return rows.map((r) => `${r.url} ${r.status} ${r.png ? `${r.png.width}x${r.png.height}` : ''}`.trim())
  })

  await recorder.step('F head declares apple-touch-icon and viewport-fit=cover', async () => {
    const html = await readFile(join(outputDir, 'index.html'), 'utf8')
    assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/)
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/)
    assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest"/)
    return 'present in built index.html'
  })

  await recorder.step('F maskable icon: outer 10% band is background #172018; centre is artwork', async () => {
    const context = await browser.newContext({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 } })
    const { page } = await openShellPage(context, allErrors)
    try {
      await page.goto(`${server.origin}/`, { waitUntil: 'networkidle' })
      const samples = {}
      for (const file of ['icon-maskable-512.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
        samples[file] = await page.evaluate(sampleImage, `/${file}`)
      }
      const maskable = samples['icon-maskable-512.png']
      assert.equal(maskable.borderMismatches, 0, `maskable outer 10% band must be all background (${JSON.stringify(maskable)})`)
      assert.ok(maskable.centreDifferent > 1000, 'centre contains artwork')
      for (const [file, sample] of Object.entries(samples)) {
        assert.equal(sample.minAlpha, 255, `${file} opaque in browser decode`)
      }
      evidence.iconPixels = samples
      return samples
    } finally {
      await context.close()
    }
  })

  // H. Install / offline on Chromium.
  const profile = await mkdtemp(join(tmpdir(), 'strawalarm-r2-install-'))
  try {
    await recorder.step('H1 manifest fetched by the page and valid', async () => {
      const context = await browser.newContext({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 } })
      const { page } = await openShellPage(context, allErrors)
      try {
        await page.goto(`${server.origin}/`, { waitUntil: 'networkidle' })
        const link = await page.locator('link[rel=manifest]').getAttribute('href')
        assert.equal(link, '/manifest.webmanifest')
        const fetched = await page.evaluate(async () => {
          const response = await fetch('/manifest.webmanifest')
          return { status: response.status, type: response.headers.get('content-type'), json: await response.json() }
        })
        assert.equal(fetched.status, 200)
        assert.match(fetched.type, /manifest|json/)
        assert.equal(fetched.json.display, 'standalone')
        evidence.install.manifestFetch = { status: fetched.status, contentType: fetched.type }
        return evidence.install.manifestFetch
      } finally {
        await context.close()
      }
    })

    // Session 1: install on first load, then control after reload (H2).
    const persistent1 = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' })
    const { page: first, cdp: firstCdp } = await openShellPage(persistent1, allErrors)
    await recorder.step('H2 service worker registered, active, and controlling after reload', async () => {
      await first.goto(`${server.origin}/`, { waitUntil: 'networkidle' })
      const afterFirstLoad = await first.evaluate(() => ({ controlled: Boolean(navigator.serviceWorker.controller) }))
      await first.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).some((r) => r.active?.scriptURL.endsWith('/sw.js')), null, { timeout: 20000 })
      await first.reload({ waitUntil: 'networkidle' })
      await first.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 20000 })
      const state = await first.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        return { activeState: registration.active?.state, scriptEndsWithSw: registration.active?.scriptURL.endsWith('/sw.js'), controllerIsSw: navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js') }
      })
      assert.equal(state.activeState, 'activated')
      assert.equal(state.controllerIsSw, true)
      evidence.serviceWorker = { controlledOnVeryFirstLoad: afterFirstLoad.controlled, afterReload: state }
      return evidence.serviceWorker
    })
    await recorder.step('H4 install eligibility observed (beforeinstallprompt NOT required)', async () => {
      await first.waitForTimeout(1500)
      const observed = await first.evaluate(() => ({
        beforeinstallpromptFired: window.__installPromptFired,
        displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
      }))
      evidence.install.observed = { ...observed, note: 'Recorded only. Chromium headless may or may not fire it; install is not a pass/fail condition.' }
      return evidence.install.observed
    })
    await persistent1.close()

    // Session 2: cold start of a NEW browser process on the same profile, offline (H3).
    await recorder.step('H3 cold-start offline (new browser process, HTTP cache cleared) renders the same shell', async () => {
      const persistent2 = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' })
      try {
        const { page, cdp } = await openShellPage(persistent2, allErrors)
        const payloads = []
        const manifestResponses = []
        const iconResponses = []
        page.on('response', (response) => {
          const path = new URL(response.url()).pathname
          if (path.endsWith('/_payload.json')) payloads.push({ url: response.url(), status: response.status(), fromSW: response.fromServiceWorker() })
          if (path === '/manifest.webmanifest') manifestResponses.push({ status: response.status(), fromSW: response.fromServiceWorker() })
          if (path === '/apple-touch-icon.png' || path === '/icon-192.png') iconResponses.push({ path, status: response.status(), fromSW: response.fromServiceWorker() })
        })
        await cdp.send('Network.enable')
        await cdp.send('Network.clearBrowserCache')
        await persistent2.setOffline(true)
        await page.goto(`${server.origin}/`, { waitUntil: 'networkidle', timeout: 30000 })
        await expectShell(page)
        const offlineManifest = await page.evaluate(async () => {
          const response = await fetch('/manifest.webmanifest')
          return response.status
        })
        assert.equal(offlineManifest, 200, 'manifest is available offline')
        const offlineIcons = await page.evaluate(async () => {
          const statuses = {}
          for (const path of ['/apple-touch-icon.png', '/icon-192.png']) statuses[path] = (await fetch(path)).status
          return statuses
        })
        assert.deepEqual(offlineIcons, { '/apple-touch-icon.png': 200, '/icon-192.png': 200 }, 'icons available offline')
        await page.screenshot({ path: resolve(evidenceDir, 'offline-cold-start-390x844.png'), fullPage: true })
        const offlinePayload = payloads.find((p) => /\/_payload\.json\?_b=[^&]+(?:&|$)/.test(p.url))
        if (expectPayload) {
          assert.ok(offlinePayload, 'offline cold start must request the build-query payload')
          assert.equal(offlinePayload.status, 200)
          assert.equal(offlinePayload.fromSW, true, 'payload must come from the Service Worker precache')
        }
        const manifestFromSw = manifestResponses.some((m) => m.fromSW)
        assert.equal(manifestFromSw, true, 'manifest must come from the Service Worker precache while offline')
        assert.ok(iconResponses.length === 0 || iconResponses.every((i) => i.status === 200), 'icons (when requested) return 200')
        evidence.offline = {
          payload: offlinePayload ?? null,
          manifestOfflineStatus: offlineManifest,
          manifestFromServiceWorker: manifestFromSw,
          iconRequests: iconResponses,
          expectPayload,
        }
        return evidence.offline
      } finally {
        await persistent2.close()
      }
    })
  } finally {
    await rm(profile, { recursive: true, force: true })
  }

  // Pixel 7 emulation evidence.
  await recorder.step('H Pixel 7 emulation: shell renders, no horizontal overflow, screenshot evidence', async () => {
    const context = await browser.newContext({ serviceWorkers: 'allow', ...devices['Pixel 7'] })
    const { page } = await openShellPage(context, allErrors)
    try {
      await page.goto(`${server.origin}/`, { waitUntil: 'networkidle' })
      await expectShell(page)
      const metrics = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, userAgentMobile: /Android/.test(navigator.userAgent), dpr: window.devicePixelRatio }))
      assert.ok(metrics.scrollWidth <= metrics.innerWidth)
      await page.screenshot({ path: resolve(evidenceDir, 'pixel7-emulation-full.png'), fullPage: true })
      await page.screenshot({ path: resolve(evidenceDir, 'pixel7-emulation-viewport.png') })
      evidence.pixel7 = { device: 'Pixel 7 (Playwright devices profile)', ...metrics }
      return evidence.pixel7
    } finally {
      await context.close()
    }
  })

  evidence.errors = allErrors
  assert.equal(hasAnyError(allErrors), false, `browser error collections must be empty: ${JSON.stringify(allErrors)}`)
  await writeFile(resolve(evidenceDir, 'pwa-shell-results.json'), JSON.stringify({ ...evidence, checks: recorder.checks, browser: browser.version(), finishedAt: new Date().toISOString() }, null, 2))
  console.log(JSON.stringify({ result: 'PASS', suite: 'pwa-shell', browser: browser.version(), checks: recorder.checks.map((c) => `${c.status} ${c.id}`), errors: allErrors }, null, 2))
} catch (error) {
  await writeFile(resolve(evidenceDir, 'pwa-shell-results.json'), JSON.stringify({ ...evidence, checks: recorder.checks, failure: error.message, errors: allErrors }, null, 2)).catch(() => {})
  console.error(JSON.stringify({ result: 'FAIL', suite: 'pwa-shell', message: error.message, checks: recorder.checks.map((c) => `${c.status} ${c.id}`), errors: allErrors }, null, 2))
  process.exitCode = 1
} finally {
  if (browser) await browser.close()
  if (server) await server.close()
}
