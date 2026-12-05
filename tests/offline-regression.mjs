import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const outputDir = resolve(process.env.PWA_TEST_OUTPUT_DIR ?? '.output/public')
const port = Number(process.env.PWA_TEST_PORT ?? 4179)
const origin = `http://127.0.0.1:${port}`
const expectPayload = process.env.PWA_EXPECT_PAYLOAD !== 'false'
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
}

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, origin).pathname)
    const relativePath = normalize(pathname).replace(/^[/\\]+/, '')
    const filePath = join(outputDir, relativePath || 'index.html')
    if (!filePath.startsWith(`${outputDir}/`) && filePath !== join(outputDir, 'index.html')) {
      response.writeHead(403).end('Forbidden')
      return
    }
    const info = await stat(filePath)
    if (!info.isFile()) throw new Error('Not a file')
    response.writeHead(200, { 'content-type': mimeTypes[extname(filePath)] ?? 'application/octet-stream' })
    response.end(await readFile(filePath))
  } catch {
    response.writeHead(404).end('Not found')
  }
})

let browser
const errors = { console: [], page: [], request: [], serviceWorker: [] }
let payloadResponse

try {
  await new Promise((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolveListen)
  })

  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('ServiceWorker.enable')
  cdp.on('ServiceWorker.workerErrorReported', ({ errorMessage }) => errors.serviceWorker.push(errorMessage))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.console.push(message.text())
  })
  page.on('pageerror', (error) => errors.page.push(error.message))
  page.on('requestfailed', (request) => errors.request.push(`${request.url()}: ${request.failure()?.errorText}`))
  let captureOfflinePayload = false
  page.on('response', (response) => {
    if (captureOfflinePayload && new URL(response.url()).pathname.endsWith('/_payload.json')) {
      payloadResponse = response
    }
  })

  const swPath = join(outputDir, 'sw.js')
  const swSource = await readFile(swPath, 'utf8')
  if (expectPayload) {
    assert.match(swSource, /url:`_payload\.json`,revision:/, 'Nuxt payload must be in Workbox precache manifest')
    assert.match(swSource, /ignoreURLParametersMatching:\[\/\^_b\$\/\]/, 'Workbox must ignore only Nuxt _b build query')
  }

  await page.goto(origin, { waitUntil: 'networkidle' })
  await page.waitForFunction(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations()
    return registrations.some((registration) => registration.active?.scriptURL.endsWith('/sw.js'))
  }, null, { timeout: 15000 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 })
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    if (!registration.active) throw new Error('Service Worker is not active')
  })

  await cdp.send('Network.enable')
  await cdp.send('Network.clearBrowserCache')
  await context.setOffline(true)
  payloadResponse = undefined
  captureOfflinePayload = true
  await page.reload({ waitUntil: 'networkidle', timeout: 20000 })
  captureOfflinePayload = false

  assert.equal(await page.title(), 'StrawAlarm')
  assert.equal(await page.locator('main').count(), 1)
  assert.equal(await page.locator('h1').innerText(), '鬧鐘由 iPhone 響起，管理由你掌握。')
  assert.ok(await page.getByText('安全驗證中', { exact: true }).isVisible())
  assert.ok(await page.getByText(/不會建立、修改或刪除任何鬧鐘/).isVisible())
  assert.equal(await page.getByRole('button', { name: '尚未啟用' }).isDisabled(), true)
  if (expectPayload) {
    assert.ok(payloadResponse, 'Offline reload must request the Nuxt payload')
    assert.match(payloadResponse.url(), /\/_payload\.json\?_b=[^&]+(?:&|$)/, 'Payload request must use documented _b build query')
    assert.equal(payloadResponse.status(), 200, 'Payload must be returned successfully while offline')
    assert.equal(payloadResponse.fromServiceWorker(), true, 'Payload query response must come from the Service Worker precache')
  } else {
    assert.equal(payloadResponse, undefined, 'Payload-disabled variant must not request an extracted payload')
  }
  assert.deepEqual(errors, { console: [], page: [], request: [], serviceWorker: [] }, 'Browser and Service Worker error collections must be empty')

  console.log(JSON.stringify({
    result: 'PASS',
    viewport: '390x844',
    browser: browser.version(),
    serviceWorkerControlled: true,
    httpCacheClearedBeforeOfflineReload: true,
    payloadUrl: payloadResponse?.url() ?? null,
    payloadStatus: payloadResponse?.status() ?? null,
    payloadFromServiceWorker: payloadResponse?.fromServiceWorker() ?? null,
    visibleChecks: ['title', 'main', 'h1', 'safety heading and text', 'disabled alarm control'],
    errors,
  }, null, 2))
  await context.close()
} catch (error) {
  console.error(JSON.stringify({ failure: error.message, errors }, null, 2))
  process.exitCode = 1
} finally {
  if (browser) await browser.close()
  await new Promise((resolveClose) => server.close(resolveClose))
}
