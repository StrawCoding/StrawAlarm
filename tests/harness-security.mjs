import assert from 'node:assert/strict'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const root = resolve(new URL('..', import.meta.url).pathname)
const destination = join(resolve(tmpdir()), `strawalarm-variant-${randomUUID()}`)
const sentinel = 'caller-owned-data-must-survive'
await mkdir(destination)
await writeFile(join(destination, 'sentinel.txt'), sentinel)
try {
  const result = spawnSync(process.execPath, ['tests/build-config-variant.mjs', 'build-b', destination], {
    cwd: root,
    encoding: 'utf8',
  })
  const sentinelAfterRun = await readFile(join(destination, 'sentinel.txt'), 'utf8').catch(() => null)
  assert.notEqual(result.status, 0, `variant builder must refuse an existing caller-owned destination; stdout=${result.stdout}; stderr=${result.stderr}`)
  assert.match(result.stderr, /EEXIST/, 'existing destination must fail at atomic directory creation')
  assert.equal(sentinelAfterRun, sentinel, 'variant builder must preserve caller-owned data')
} finally {
  await rm(destination, { recursive: true, force: true })
}
console.log('PASS: existing caller-owned destination is refused and preserved')
