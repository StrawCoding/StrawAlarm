import { cp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

const root = resolve(new URL('..', import.meta.url).pathname)
const [variant, destinationArg] = process.argv.slice(2)
const destination = resolve(destinationArg ?? '')
const edits = {
  'ssr-off': source => source.replace('export default defineNuxtConfig({', 'export default defineNuxtConfig({\n  ssr: false,'),
  'payload-off': source => source.replace('export default defineNuxtConfig({', 'export default defineNuxtConfig({\n  experimental: { payloadExtraction: false },'),
  'build-b': source => source.replace("content: '#172018'", "content: '#172019'"),
}
if (!edits[variant] || !destinationArg) {
  console.error('Usage: node tests/build-config-variant.mjs <ssr-off|payload-off|build-b> <absolute-output-project-dir>')
  process.exit(2)
}
const safeTempRoot = resolve(tmpdir())
if (dirname(destination) !== safeTempRoot || !/^strawalarm-variant-[a-z0-9-]+$/.test(basename(destination))) {
  throw new Error(`Refusing unsafe destination; use a direct child of ${safeTempRoot} named strawalarm-variant-<label>`)
}
let ownsDestination = false
try {
  await mkdir(destination, { recursive: false })
  ownsDestination = true
  for (const entry of ['app', 'assets', 'components', 'pages', 'public', 'server', 'shared', 'package.json', 'package-lock.json', 'nuxt.config.ts', 'tsconfig.json']) {
    try { await cp(resolve(root, entry), resolve(destination, entry), { recursive: true }) }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  await symlink(resolve(root, 'node_modules'), resolve(destination, 'node_modules'), 'dir')
  const configPath = resolve(destination, 'nuxt.config.ts')
  const original = await readFile(configPath, 'utf8')
  const edited = edits[variant](original)
  if (edited === original) throw new Error(`Variant ${variant} did not modify the expected Nuxt config token`)
  await writeFile(configPath, edited)
  const result = spawnSync('npm', ['run', 'build'], { cwd: destination, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`Variant build failed with status ${result.status ?? 'unknown'}`)
  console.log(JSON.stringify({ variant, project: destination, publicOutput: resolve(destination, '.output/public') }, null, 2))
} catch (error) {
  if (ownsDestination && dirname(destination) === safeTempRoot && /^strawalarm-variant-[a-z0-9-]+$/.test(basename(destination))) {
    await rm(destination, { recursive: true, force: true })
  }
  throw error
}
