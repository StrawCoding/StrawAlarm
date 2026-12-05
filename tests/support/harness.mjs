// Shared, self-contained helpers for the R2 acceptance tests (tests/a11y.mjs, tests/pwa-shell.mjs).
// The M1 offline harnesses (offline-regression.mjs, offline-lifecycle.mjs) intentionally keep their own code.
import { createServer } from 'node:http'
import { mkdir, readFile, realpath, stat } from 'node:fs/promises'
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path'

export const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
}

function insideRoot(root, file) {
  const rel = relative(root, file)
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

// Serves a built static directory. Every candidate is realpath-resolved and must stay inside the
// real build root (blocks traversal and symlink escape). Unknown HTML navigations fall back to index.html,
// mirroring the product's navigateFallback.
export async function startStaticServer({ root, port }) {
  const realRoot = await realpath(resolve(root))
  const origin = `http://127.0.0.1:${port}`
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, origin).pathname)
      const requested = resolve(realRoot, `.${pathname === '/' ? '/index.html' : pathname}`)
      let file
      try {
        file = await realpath(requested)
        if (!insideRoot(realRoot, file) || !(await stat(file)).isFile()) throw new Error('outside root or not a file')
      } catch {
        if (request.method === 'GET' && request.headers.accept?.includes('text/html')) file = join(realRoot, 'index.html')
        else {
          response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found')
          return
        }
      }
      response.writeHead(200, { 'content-type': mimeTypes[extname(file)] ?? 'application/octet-stream' })
      response.end(await readFile(file))
    } catch {
      response.writeHead(500).end('error')
    }
  })
  await new Promise((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolveListen)
  })
  return { origin, realRoot, close: () => new Promise((resolveClose) => server.close(resolveClose)) }
}

// Collects every browser-side error channel; any entry fails the acceptance run (zero-error policy from M1).
export function createErrorSink() {
  return { console: [], page: [], request: [], serviceWorker: [] }
}

export function attachErrorListeners(page, cdp, errors) {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.console.push(message.text())
  })
  page.on('pageerror', (error) => errors.page.push(error.message))
  page.on('requestfailed', (request) => errors.request.push(`${request.url()}: ${request.failure()?.errorText}`))
  if (cdp) cdp.on('ServiceWorker.workerErrorReported', ({ errorMessage }) => errors.serviceWorker.push(errorMessage))
}

export function hasAnyError(errors) {
  return Object.values(errors).some((list) => list.length > 0)
}

// Step recorder: every check produces a named PASS/FAIL entry; the first failure is re-thrown.
export function createRecorder() {
  const checks = []
  return {
    checks,
    async step(id, fn) {
      try {
        const detail = await fn()
        checks.push({ id, status: 'PASS', detail: detail ?? null })
        console.log(`PASS ${id}`)
        return detail
      } catch (error) {
        checks.push({ id, status: 'FAIL', message: error.message })
        console.log(`FAIL ${id}: ${error.message}`)
        throw error
      }
    },
  }
}

export async function ensureDir(path) {
  await mkdir(path, { recursive: true })
  return path
}

// Reads a PNG IHDR (+ scans chunk names) without any decoder. Returns dimensions and alpha facts.
export function readPngHeader(buffer) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (!signature.every((byte, index) => buffer[index] === byte)) throw new Error('not a PNG (bad signature)')
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') throw new Error('first chunk is not IHDR')
  const width = buffer.readUInt32BE(16)
  const height = buffer.readUInt32BE(20)
  const bitDepth = buffer[24]
  const colorType = buffer[25]
  const chunks = []
  let offset = 8
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    chunks.push(type)
    offset += 12 + length
    if (type === 'IEND') break
  }
  return { width, height, bitDepth, colorType, hasAlphaChannel: colorType === 4 || colorType === 6, hasTransparencyChunk: chunks.includes('tRNS'), chunks }
}
