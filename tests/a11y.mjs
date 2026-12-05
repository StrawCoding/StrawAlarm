// R2 accessibility, theme, reduced-motion, responsive and safe-area acceptance (Chromium via Playwright).
// Run after `npm run build`: node tests/a11y.mjs   (env: PWA_TEST_OUTPUT_DIR, PWA_A11Y_PORT, PWA_EVIDENCE_DIR)
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {
  attachErrorListeners,
  createErrorSink,
  createRecorder,
  ensureDir,
  hasAnyError,
  startStaticServer,
} from './support/harness.mjs'

const outputDir = resolve(process.env.PWA_TEST_OUTPUT_DIR ?? '.output/public')
const port = Number(process.env.PWA_A11Y_PORT ?? 4181)
const evidenceDir = await ensureDir(resolve(process.env.PWA_EVIDENCE_DIR ?? '.output/test-evidence'))
const THEME_KEY = 'strawalarm.theme'
const EXPECTED_VIEWPORT_META = 'width=device-width, initial-scale=1, viewport-fit=cover'
const DISABLED_REASON = '完成 iPhone 實機驗證後，這裡才會顯示並管理由 StrawAlarm 明確擁有的鬧鐘。'
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']
const CHECK_VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]
const RWD_WIDTHS = [320, 390, 768, 1280]

const recorder = createRecorder()
const evidence = { startedAt: new Date().toISOString(), axe: [], contrast: {}, focus: {}, errors: {} }
const allErrors = createErrorSink()
let server
let browser

// Runs inside the page. Resolves any colour (including oklch) to sRGB via canvas.
function pageContrastAudit() {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const rgba = (css) => {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = '#000000'
    ctx.fillStyle = css
    ctx.fillRect(0, 0, 1, 1)
    const d = ctx.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], d[3] / 255]
  }
  const lum = ([r, g, b]) => {
    const [R, G, B] = [r, g, b].map((v) => {
      const s = v / 255
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * R + 0.7152 * G + 0.0722 * B
  }
  const ratio = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)]
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  }
  const backdrop = (el) => {
    for (let node = el; node; node = node.parentElement) {
      const [r, g, b, a] = rgba(getComputedStyle(node).backgroundColor)
      if (a > 0) return [r, g, b]
    }
    return [255, 255, 255]
  }
  const rows = []
  for (const el of document.querySelectorAll('h1, h2, p, span, strong, a, button')) {
    const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('')
    if (!ownText || el.closest('[aria-hidden="true"]')) continue
    if (el.disabled) {
      rows.push({ text: ownText, disabledExempt: true })
      continue
    }
    const style = getComputedStyle(el)
    const [r, g, b] = rgba(style.color)
    const bg = backdrop(el)
    rows.push({
      text: ownText.slice(0, 28),
      tag: el.tagName.toLowerCase(),
      ratio: Math.round(ratio([r, g, b], bg) * 100) / 100,
      fontSizePx: parseFloat(style.fontSize),
      fontWeight: style.fontWeight,
    })
  }
  return rows
}

// Runs inside the page for the currently focused element.
function pageFocusInfo() {
  const el = document.activeElement
  if (!el || el === document.body) return null
  const style = getComputedStyle(el)
  const label = el.id ? `#${el.id}` : (el.getAttribute('aria-label') || el.textContent.trim()).slice(0, 20)
  return {
    label,
    tag: el.tagName.toLowerCase(),
    focusVisible: el.matches(':focus-visible'),
    outlineStyle: style.outlineStyle,
    outlineWidthPx: parseFloat(style.outlineWidth),
    outlineColor: style.outlineColor,
  }
}

async function openPage({ viewport, device, colorScheme, reducedMotion, storedTheme, errors }) {
  const options = { serviceWorkers: 'allow', colorScheme, reducedMotion, ...(device ?? { viewport }) }
  const context = await browser.newContext(options)
  if (storedTheme) {
    await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_KEY, storedTheme])
  }
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('ServiceWorker.enable')
  attachErrorListeners(page, cdp, errors)
  await page.goto(`${server.origin}/`, { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForFunction(() => Boolean(document.querySelector('#__nuxt')?.__vue_app__), null, { timeout: 20000 })
  return { context, page, cdp }
}

function parseSeconds(value) {
  const parts = value.split(',').map((part) => part.trim())
  return Math.max(...parts.map((part) => (part.endsWith('ms') ? parseFloat(part) / 1000 : parseFloat(part))))
}

try {
  server = await startStaticServer({ root: outputDir, port })
  browser = await chromium.launch({ headless: true })

  // A. Accessibility: axe on / for light and dark at three viewports, plus semantic assertions.
  for (const theme of ['light', 'dark']) {
    for (const viewport of CHECK_VIEWPORTS) {
      const id = `A axe ${theme} ${viewport.width}x${viewport.height}`
      await recorder.step(id, async () => {
        const { context, page } = await openPage({ viewport, storedTheme: theme, errors: allErrors })
        try {
          assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme)
          assert.equal(await page.evaluate(() => document.documentElement.lang), 'zh-Hant')
          assert.equal(await page.locator('h1').count(), 1, 'exactly one h1')
          assert.equal(await page.getByRole('banner').count(), 1, 'header landmark (banner)')
          assert.equal(await page.getByRole('main').count(), 1, 'main landmark')
          assert.equal(await page.getByRole('contentinfo').count(), 1, 'footer landmark (contentinfo)')
          const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()
          const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
          const summary = {
            theme,
            viewport: `${viewport.width}x${viewport.height}`,
            violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.map((n) => n.target.join(' ')), html: v.nodes.map((n) => n.html.slice(0, 160)) })),
            passes: results.passes.length,
            incomplete: results.incomplete.map((v) => v.id),
            colorContrastPassed: results.passes.some((p) => p.id === 'color-contrast'),
          }
          evidence.axe.push(summary)
          if (blocking.length > 0) console.log(JSON.stringify(summary.violations, null, 2))
          assert.deepEqual(blocking.map((v) => `${v.id}(${v.impact})`), [], 'zero critical/serious axe violations')
          await page.screenshot({ path: resolve(evidenceDir, `a11y-${theme}-${viewport.width}x${viewport.height}.png`), fullPage: true })
          return summary
        } finally {
          await context.close()
        }
      })
    }
  }

  await recorder.step('A contrast: body text >= 4.5:1 (light and dark, 390 and 1280)', async () => {
    const rows = {}
    for (const theme of ['light', 'dark']) {
      for (const viewport of [CHECK_VIEWPORTS[1], CHECK_VIEWPORTS[2]]) {
        const { context, page } = await openPage({ viewport, storedTheme: theme, errors: allErrors })
        const audit = await page.evaluate(pageContrastAudit)
        await context.close()
        const enforced = audit.filter((row) => !row.disabledExempt)
        const failing = enforced.filter((row) => row.ratio < 4.5)
        assert.deepEqual(failing, [], `${theme} ${viewport.width}: text below 4.5:1`)
        assert.ok(enforced.some((row) => row.tag === 'p'), 'body paragraphs were audited')
        rows[`${theme}-${viewport.width}`] = { minRatio: Math.min(...enforced.map((r) => r.ratio)), checked: enforced.length, disabledExempt: audit.filter((r) => r.disabledExempt).map((r) => r.text) }
      }
    }
    evidence.contrast = rows
    return rows
  })

  await recorder.step('A landmarks, single h1 and disabled-reason association (accessibility tree)', async () => {
    const { context, page, cdp } = await openPage({ viewport: CHECK_VIEWPORTS[1], storedTheme: 'light', errors: allErrors })
    try {
      assert.equal(await page.getByRole('button', { name: '尚未啟用' }).getAttribute('aria-describedby'), 'disabled-reason')
      assert.equal(await page.locator('#disabled-reason').innerText(), DISABLED_REASON)
      assert.equal(await page.getByRole('button', { name: '尚未啟用' }).isDisabled(), true)
      const tree = await cdp.send('Accessibility.getFullAXTree')
      const button = tree.nodes.find((n) => n.role?.value === 'button' && n.name?.value === '尚未啟用')
      assert.ok(button, 'disabled button present in accessibility tree')
      const description = button.description?.value ?? ''
      assert.equal(description, DISABLED_REASON, 'accessible description of disabled button equals the reason text')
      return { accessibleDescription: description }
    } finally {
      await context.close()
    }
  })

  await recorder.step('A keyboard: Tab order reaches disabled reason; every enabled control shows focus ring', async () => {
    const { context, page } = await openPage({ viewport: CHECK_VIEWPORTS[1], storedTheme: 'light', errors: allErrors })
    try {
      await page.evaluate(() => document.activeElement?.blur())
      const sequence = []
      for (let i = 0; i < 16; i += 1) {
        await page.keyboard.press('Tab')
        const info = await page.evaluate(pageFocusInfo)
        if (!info) break
        sequence.push(info)
      }
      const interactive = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
        .filter((el) => !el.disabled && el.getAttribute('tabindex') !== '-1')
        .map((el) => (el.id ? `#${el.id}` : (el.getAttribute('aria-label') || el.textContent.trim()).slice(0, 20))))
      const labels = sequence.map((s) => s.label)
      assert.ok(labels.includes('#disabled-reason'), `Tab order must reach the disabled-reason text; saw ${labels.join(' | ')}`)
      assert.deepEqual([...labels].sort(), [...interactive].sort(), 'Tab sequence equals the set of enabled interactive elements')
      for (const item of sequence) {
        assert.equal(item.focusVisible, true, `${item.label} is focus-visible`)
        assert.equal(item.outlineStyle, 'solid', `${item.label} has a solid focus outline`)
        assert.ok(item.outlineWidthPx >= 2, `${item.label} outline width >= 2px`)
      }
      evidence.focus = { order: sequence }
      return { order: labels }
    } finally {
      await context.close()
    }
  })

  // B. Theme control: default 系統, stored under strawalarm.theme, follows OS live.
  await recorder.step('B theme: 系統 default, stored preference, live OS follow, persistence', async () => {
    const { context, page } = await openPage({ viewport: CHECK_VIEWPORTS[1], colorScheme: 'light', errors: allErrors })
    try {
      const pressed = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[role=group] button')].map((b) => [b.textContent.trim(), b.getAttribute('aria-pressed')])))
      const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
      const stored = () => page.evaluate((key) => window.localStorage.getItem(key), THEME_KEY)
      assert.equal(await theme(), 'light', 'OS light => system resolves light')
      assert.deepEqual(await pressed(), { 系統: 'true', 淺色: 'false', 深色: 'false' }, 'default pressed control is 系統')
      assert.equal(await stored(), null, 'no stored preference by default')
      await page.getByRole('button', { name: '深色' }).click()
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
      assert.equal(await stored(), 'dark')
      await page.reload({ waitUntil: 'networkidle' })
      await page.waitForFunction(() => Boolean(document.querySelector('#__nuxt')?.__vue_app__))
      assert.equal(await theme(), 'dark', 'stored dark survives reload (bootstrap before paint)')
      await page.waitForFunction(() => document.querySelector('[role=group] button[aria-pressed="true"]')?.textContent.trim() === '深色')
      await page.getByRole('button', { name: '淺色' }).click()
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
      assert.equal(await stored(), 'light')
      await page.getByRole('button', { name: '系統' }).click()
      await page.waitForFunction(() => window.localStorage.getItem('strawalarm.theme') === 'system')
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 5000 })
      await page.emulateMedia({ colorScheme: 'light' })
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5000 })
      await page.getByRole('button', { name: '深色' }).click()
      await page.screenshot({ path: resolve(evidenceDir, 'theme-dark-control-390x844.png'), fullPage: true })
      assert.equal(await theme(), 'dark')
      return { storedFinal: await stored(), pressedAfterDark: await pressed() }
    } finally {
      await context.close()
    }
  })

  await recorder.step('B theme: no stored preference and OS dark => dark', async () => {
    const { context, page } = await openPage({ viewport: CHECK_VIEWPORTS[1], colorScheme: 'dark', errors: allErrors })
    try {
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark')
      const bodyBackground = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
      return { bodyBackground }
    } finally {
      await context.close()
    }
  })

  // C. Reduced motion.
  await recorder.step('C reduced motion: theme control and layout transitions/animations ~0ms', async () => {
    const probe = async (reducedMotion) => {
      const { context, page } = await openPage({ viewport: CHECK_VIEWPORTS[1], reducedMotion, storedTheme: 'light', errors: allErrors })
      try {
        return await page.evaluate(() => {
          const pick = (el) => {
            const s = getComputedStyle(el)
            return { transitionDuration: s.transitionDuration, animationDuration: s.animationDuration }
          }
          const targets = {
            themeButtons: [...document.querySelectorAll('[role=group] button')],
            header: [document.querySelector('header')],
            main: [document.querySelector('main')],
            statusAside: [document.querySelector('[role=status]')],
            disabledReason: [document.querySelector('#disabled-reason')],
          }
          return Object.fromEntries(Object.entries(targets).map(([name, els]) => [name, els.map(pick)]))
        })
      } finally {
        await context.close()
      }
    }
    const reduced = await probe('reduce')
    const normal = await probe('no-preference')
    for (const [name, list] of Object.entries(reduced)) {
      for (const item of list) {
        assert.ok(parseSeconds(item.transitionDuration) <= 0.001, `${name} transition-duration ~0 under reduce: ${item.transitionDuration}`)
        assert.ok(parseSeconds(item.animationDuration) <= 0.001, `${name} animation-duration ~0 under reduce: ${item.animationDuration}`)
      }
    }
    assert.ok(parseSeconds(normal.themeButtons[0].transitionDuration) > 0.1, 'normal motion keeps the 150ms colour transition (proves the probe is meaningful)')
    evidence.motion = { reduce: reduced, normalThemeButtonTransition: normal.themeButtons[0].transitionDuration }
    return evidence.motion
  })

  // D. Responsive: no horizontal overflow; header controls >= 44x44 CSS px.
  await recorder.step('D responsive: no horizontal overflow at 320/390/768/1280; header controls >= 44x44', async () => {
    const rows = []
    for (const width of RWD_WIDTHS) {
      const { context, page } = await openPage({ viewport: { width, height: 800 }, storedTheme: 'light', errors: allErrors })
      try {
        const metrics = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll('header a, header [role=group] button')].map((el) => {
            const r = el.getBoundingClientRect()
            return { label: el.textContent.trim() || el.getAttribute('aria-label'), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, right: Math.round(r.right), left: Math.round(r.left) }
          })
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            boxes,
          }
        })
        assert.ok(metrics.scrollWidth <= metrics.innerWidth, `width ${width}: scrollWidth ${metrics.scrollWidth} > innerWidth ${metrics.innerWidth}`)
        for (const box of metrics.boxes) {
          assert.ok(box.w >= 44 && box.h >= 44, `width ${width}: ${box.label} is ${box.w}x${box.h}, needs >= 44x44`)
          assert.ok(box.left >= 0 && box.right <= width, `width ${width}: ${box.label} inside viewport`)
        }
        rows.push({ width, scrollWidth: metrics.scrollWidth, innerWidth: metrics.innerWidth, touchTargets: metrics.boxes })
        if (width === 320) await page.screenshot({ path: resolve(evidenceDir, 'rwd-320x640.png'), fullPage: true })
      } finally {
        await context.close()
      }
    }
    evidence.rwd = rows
    return rows.map((r) => ({ width: r.width, scrollWidth: r.scrollWidth, innerWidth: r.innerWidth, minTarget: Math.min(...r.touchTargets.map((t) => Math.min(t.w, t.h))) }))
  })

  // E. iOS Safe Area: viewport-fit=cover, env() CSS with 0px fallbacks, no clipping in emulation.
  await recorder.step('E safe area: viewport-fit=cover, env() presence and no clipping', async () => {
    const { context, page } = await openPage({ viewport: CHECK_VIEWPORTS[1], storedTheme: 'light', errors: allErrors })
    try {
      const meta = await page.evaluate(() => document.querySelector('meta[name="viewport"]')?.getAttribute('content'))
      assert.equal(meta, EXPECTED_VIEWPORT_META)
      const cssHref = await page.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href))
      let css = ''
      for (const href of cssHref) css += await (await fetch(href)).text()
      for (const pattern of [
        /env\(safe-area-inset-top,\s*0(px)?\)/,
        /env\(safe-area-inset-bottom,\s*0(px)?\)/,
        /env\(safe-area-inset-left,\s*0(px)?\)/,
        /env\(safe-area-inset-right,\s*0(px)?\)/,
      ]) {
        assert.match(css, pattern, `CSS contains ${pattern}`)
      }
      const geometry = await page.evaluate(() => {
        const headerStyle = getComputedStyle(document.querySelector('header'))
        const rect = (sel) => {
          const r = document.querySelector(sel).getBoundingClientRect()
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
        }
        return {
          headerPaddingTop: headerStyle.paddingTop,
          headerPaddingLeft: headerStyle.paddingLeft,
          bodyPaddingBottom: getComputedStyle(document.body).paddingBottom,
          header: rect('header'),
          main: rect('main'),
          footer: rect('footer'),
          innerWidth: window.innerWidth,
        }
      })
      assert.equal(geometry.headerPaddingTop, '16px', 'fallback top inset is 0px => 1rem padding')
      assert.equal(geometry.bodyPaddingBottom, '0px')
      for (const key of ['header', 'main', 'footer']) {
        assert.ok(geometry[key].left >= 0 && geometry[key].right <= geometry.innerWidth, `${key} not clipped horizontally`)
      }
      return { viewportMeta: meta, geometry }
    } finally {
      await context.close()
    }
  })

  evidence.errors = allErrors
  assert.equal(hasAnyError(allErrors), false, `browser error collections must be empty: ${JSON.stringify(allErrors)}`)
  const result = { result: 'PASS', suite: 'a11y', checks: recorder.checks, browser: browser.version(), axeRuns: evidence.axe.length, errors: allErrors }
  await writeFile(resolve(evidenceDir, 'a11y-results.json'), JSON.stringify({ ...evidence, checks: recorder.checks, browser: browser.version(), finishedAt: new Date().toISOString() }, null, 2))
  console.log(JSON.stringify({ ...result, checks: result.checks.map((c) => `${c.status} ${c.id}`) }, null, 2))
} catch (error) {
  await writeFile(resolve(evidenceDir, 'a11y-results.json'), JSON.stringify({ ...evidence, checks: recorder.checks, failure: error.message, errors: allErrors }, null, 2)).catch(() => {})
  console.error(JSON.stringify({ result: 'FAIL', suite: 'a11y', message: error.message, checks: recorder.checks.map((c) => `${c.status} ${c.id}`), errors: allErrors }, null, 2))
  process.exitCode = 1
} finally {
  if (browser) await browser.close()
  if (server) await server.close()
}
