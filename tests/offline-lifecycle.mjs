import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { chromium } from '@playwright/test'

const dirA = resolve(process.env.PWA_BUILD_A ?? '.output/public')
const dirB = resolve(process.env.PWA_BUILD_B ?? '.output/public-b')
const port = Number(process.env.PWA_TEST_PORT ?? 4180)
const origin = `http://127.0.0.1:${port}`
const expectPayload = process.env.PWA_EXPECT_PAYLOAD !== 'false'
const expectedBuildBThemeColor = process.env.PWA_BUILD_B_THEME_COLOR ?? '#172019'
const mime = { '.css': 'text/css', '.html': 'text/html', '.ico': 'image/x-icon', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }
let activeDir = dirA
const errors = { console: [], page: [], request: [], serviceWorker: [] }
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, origin).pathname)
    const root = await realpath(activeDir)
    const requestPath = pathname === '/' ? '/index.html' : pathname
    const requested = resolve(root, `.${requestPath.startsWith('/') ? requestPath : `/${requestPath}`}`)
    let file
    try {
      file = await realpath(requested)
      const fromRoot = relative(root, file)
      if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) throw new Error('path escapes build root')
      if (!(await stat(file)).isFile()) throw new Error('not file')
    } catch {
      if (request.method === 'GET' && request.headers.accept?.includes('text/html')) file = join(root, 'index.html')
      else throw new Error('missing or outside build root')
    }
    const realFile = await realpath(file)
    const fromRoot = relative(root, realFile)
    if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) throw new Error('path escapes build root')
    response.writeHead(200, { 'content-type': mime[extname(realFile)] ?? 'application/octet-stream' })
    response.end(await readFile(realFile))
  } catch { response.writeHead(404).end('Not found') }
})
let context
let profile
let browser
let pathProbeRoot
let pathSecurityProbe
try {
  assert.notEqual(dirA, dirB, 'A and B must be separately generated builds')
  const swA = await readFile(join(dirA, 'sw.js'), 'utf8')
  const swB = await readFile(join(dirB, 'sw.js'), 'utf8')
  assert.notEqual(swA, swB, 'Build A and B must have different Service Worker artifacts')
  await new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolveListen) })
  pathProbeRoot = await mkdtemp(join(tmpdir(), 'strawalarm-path-probe-'))
  const pathProbeBuild = join(pathProbeRoot, 'build')
  const pathProbeSentinel = 'harmless-path-containment-sentinel'
  await mkdir(pathProbeBuild)
  await writeFile(join(pathProbeRoot, 'sentinel.txt'), pathProbeSentinel)
  await symlink(join('..', 'sentinel.txt'), join(pathProbeBuild, 'escape.txt'))
  activeDir = pathProbeBuild
  const traversalResponse = await fetch(`${origin}/..%2fsentinel.txt`)
  const traversalBody = await traversalResponse.text()
  const symlinkResponse = await fetch(`${origin}/escape.txt`)
  const symlinkBody = await symlinkResponse.text()
  pathSecurityProbe = {
    traversalStatus: traversalResponse.status,
    symlinkStatus: symlinkResponse.status,
    sentinelServed: traversalBody === pathProbeSentinel || symlinkBody === pathProbeSentinel,
  }
  assert.equal(pathSecurityProbe.sentinelServed, false, 'sentinel bytes must never be served')
  activeDir = dirA
  await rm(pathProbeRoot, { recursive: true, force: true })
  pathProbeRoot = undefined
  profile = await mkdtemp(join(tmpdir(), 'strawalarm-pwa-profile-'))
  context = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' })
  const page = context.pages()[0] ?? await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('ServiceWorker.enable')
  cdp.on('ServiceWorker.workerErrorReported', ({ errorMessage }) => errors.serviceWorker.push(errorMessage))
  page.on('console', m => { if (m.type() === 'error') errors.console.push(m.text()) })
  page.on('pageerror', e => errors.page.push(e.message))
  page.on('requestfailed', r => errors.request.push(`${r.url()}: ${r.failure()?.errorText}`))
  const payloads = []
  page.on('response', r => { if (new URL(r.url()).pathname.endsWith('/_payload.json')) payloads.push({ url: r.url(), status: r.status(), fromSW: r.fromServiceWorker() }) })

  // First install must be solely the product's injected registration.
  await page.goto(origin, { waitUntil: 'networkidle' })
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).some(r => r.active?.scriptURL.endsWith('/sw.js')), null, { timeout: 20000 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 })
  const registrationState = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready
    return { active: r.active?.state, controller: navigator.serviceWorker.controller?.scriptURL }
  })
  assert.equal(registrationState.active, 'activated')

  // Isolated browser storage fixture only; not product/Dexie persistence.
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const req = indexedDB.open('strawalarm-lifecycle-fixture', 1); req.onupgradeneeded = () => req.result.createObjectStore('checks'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
    await new Promise((resolve, reject) => { const tx = db.transaction('checks', 'readwrite'); tx.objectStore('checks').put('retained-value', 'fixture-key'); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
    db.close()
  })
  const keysBefore = await page.evaluate(() => caches.keys())
  assert.ok(keysBefore.length > 0, 'Workbox cache must exist after install')
  const initialUi = { title: await page.title(), h1: await page.locator('h1').innerText() }

  // Close/reopen the same persistent profile while offline, clearing HTTP cache only.
  await cdp.send('Network.clearBrowserCache')
  await context.setOffline(true)
  await context.close()
  context = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' })
  const cold = context.pages()[0] ?? await context.newPage()
  const cdpCold = await context.newCDPSession(cold)
  await cdpCold.send('ServiceWorker.enable')
  cdpCold.on('ServiceWorker.workerErrorReported', ({ errorMessage }) => errors.serviceWorker.push(errorMessage))
  cold.on('console', m => { if (m.type() === 'error') errors.console.push(m.text()) })
  cold.on('pageerror', e => errors.page.push(e.message))
  cold.on('requestfailed', r => errors.request.push(`${r.url()}: ${r.failure()?.errorText}`))
  cold.on('response', r => { if (new URL(r.url()).pathname.endsWith('/_payload.json')) payloads.push({ url: r.url(), status: r.status(), fromSW: r.fromServiceWorker() }) })
  await context.setOffline(true)
  await cold.goto(`${origin}/unknown-route`, { waitUntil: 'domcontentloaded', timeout: 20000 })
  await cold.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 })
  await cold.waitForTimeout(1500)
  assert.equal(await cold.title(), initialUi.title)
  assert.equal(await cold.locator('h1').innerText(), initialUi.h1)
  assert.match(await cold.locator('body').innerText(), /安全驗證中/)
  const stored = await cold.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const req = indexedDB.open('strawalarm-lifecycle-fixture'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
    const value = await new Promise((resolve, reject) => { const tx = db.transaction('checks'); const req = tx.objectStore('checks').get('fixture-key'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
    db.close(); return value
  })
  assert.equal(stored, 'retained-value')
  await cdpCold.send('Network.clearBrowserCache')
  payloads.length = 0
  await cold.reload({ waitUntil: 'networkidle', timeout: 20000 })
  const storedAfterOfflineReload = await cold.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const req = indexedDB.open('strawalarm-lifecycle-fixture'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
    const value = await new Promise((resolve, reject) => { const tx = db.transaction('checks'); const req = tx.objectStore('checks').get('fixture-key'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
    db.close(); return value
  })
  assert.equal(storedAfterOfflineReload, 'retained-value')
  const offlinePayload = payloads.find(p => /\/_payload\.json\?_b=[^&]+(?:&|$)/.test(p.url))
  if (expectPayload) {
    assert.ok(offlinePayload, 'offline reload must request the build-query payload')
    assert.equal(offlinePayload.status, 200)
    assert.equal(offlinePayload.fromSW, true)
  } else {
    assert.equal(offlinePayload, undefined, 'payload-disabled build must not request an extracted payload')
  }

  // Observe the product's existing A→B update behavior; never add/update UX here.
  await context.setOffline(false)
  activeDir = dirB
  const beforeCache = await cold.evaluate(async () => {
    const entries = []
    for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys()) entries.push(request.url)
    return entries
  })
  const updateObservation = await cold.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration('/')
    if (!reg?.active || !navigator.serviceWorker.controller) throw new Error('A is not active and controlling before update')
    const oldActive = reg.active
    const oldController = navigator.serviceWorker.controller
    const oldDocument = crypto.randomUUID()
    window.__pwaUpdateDocument = oldDocument
    const installed = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('timed out waiting for updatefound/installed')), 20000)
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing
        if (!worker) { clearTimeout(timeout); reject(new Error('updatefound without installing worker')); return }
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed') {
            clearTimeout(timeout)
            resolve({ waiting: Boolean(reg.waiting), activeUnchanged: reg.active === oldActive, controllerUnchanged: navigator.serviceWorker.controller === oldController, documentUnchanged: window.__pwaUpdateDocument === oldDocument, visiblePrompt: /update|更新/i.test(document.body.innerText) })
          }
        })
      }, { once: true })
    })
    await reg.update()
    return installed
  })
  assert.equal(updateObservation.waiting, true, 'B installs as a waiting worker while A remains open')
  assert.equal(updateObservation.activeUnchanged, true)
  assert.equal(updateObservation.controllerUnchanged, true)
  assert.equal(updateObservation.documentUnchanged, true, 'operator page did not reload')
  assert.equal(updateObservation.visiblePrompt, false, 'operator sees no update prompt')

  // Close the last A client; reopening allows waiting B to activate, then verify
  // the actual B precache and its cleanup of A-only entries while offline.
  await context.close()
  context = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' })
  const updated = context.pages()[0] ?? await context.newPage()
  const cdpUpdated = await context.newCDPSession(updated)
  await cdpUpdated.send('ServiceWorker.enable')
  cdpUpdated.on('ServiceWorker.workerErrorReported', ({ errorMessage }) => errors.serviceWorker.push(errorMessage))
  updated.on('console', m => { if (m.type() === 'error') errors.console.push(m.text()) })
  updated.on('pageerror', e => errors.page.push(e.message))
  updated.on('requestfailed', r => errors.request.push(`${r.url()}: ${r.failure()?.errorText}`))
  await updated.goto(origin, { waitUntil: 'networkidle' })
  await updated.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 20000 })
  const afterActivation = await updated.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const entries = []
    for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys()) entries.push(request.url)
    return { active: registration.active?.state, waiting: Boolean(registration.waiting), entries }
  })
  assert.equal(afterActivation.active, 'activated')
  assert.equal(afterActivation.waiting, false)
  const removedCacheEntries = beforeCache.filter(url => !afterActivation.entries.includes(url))
  const addedCacheEntries = afterActivation.entries.filter(url => !beforeCache.includes(url))
  assert.ok(removedCacheEntries.length > 0, 'activation of B must remove stale A precache entries')
  assert.ok(addedCacheEntries.length > 0, 'activation of B must install its changed precache entries')
  await context.setOffline(true)
  await updated.goto(origin, { waitUntil: 'domcontentloaded', timeout: 20000 })
  const servedBuildBThemeColor = await updated.locator('meta[name="theme-color"]').getAttribute('content')
  assert.equal(servedBuildBThemeColor, expectedBuildBThemeColor, 'offline page must be served from activated build B')
  const storedAfterUpdate = await updated.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const req = indexedDB.open('strawalarm-lifecycle-fixture'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
    const value = await new Promise((resolve, reject) => { const tx = db.transaction('checks'); const req = tx.objectStore('checks').get('fixture-key'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
    db.close(); return value
  })
  assert.equal(storedAfterUpdate, 'retained-value')
  assert.deepEqual(errors, { console: [], page: [], request: [], serviceWorker: [] })
  console.log(JSON.stringify({ result: 'PASS', pathSecurityProbe, registrationState, cleanPersistentOfflineColdStart: true, offlineNavigationFallback: `${origin}/unknown-route`, payload: offlinePayload, fixturePersistence: { offlineColdStart: stored, offlineReload: storedAfterOfflineReload, afterUpdate: storedAfterUpdate, scope: 'isolated browser fixture only; not Dexie/product data' }, buildAServiceWorkerBytes: swA.length, buildBServiceWorkerBytes: swB.length, updateObservation, updateActivation: afterActivation.active, removedCacheEntries, addedCacheEntries, servedBuildBThemeColor, errors }, null, 2))
} catch (error) {
  console.error(JSON.stringify({ result: 'FAIL', message: error.message, errors }, null, 2))
  process.exitCode = 1
} finally {
  if (context) await context.close().catch(() => {})
  if (browser) await browser.close().catch(() => {})
  await new Promise(resolveClose => server.close(resolveClose))
  if (profile) await rm(profile, { recursive: true, force: true })
  if (pathProbeRoot) await rm(pathProbeRoot, { recursive: true, force: true })
}
