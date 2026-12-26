// The license rule (CLAUDE.md, Hard rules), checked against every package in the lockfile, so
// packages for other platforms are covered too.
// shortcut: code a package bundles inside itself isn't seen, check that by hand before shipping a
// runtime dependency that bundles others.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { it } from 'node:test'

const ALLOWED = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'MIT OR Apache-2.0']

it('every locked package has an allowed license', () => {
  const lock: { packages: Record<string, { license?: string }> } = JSON.parse(
    readFileSync('package-lock.json', 'utf8'),
  )
  const outside = Object.entries(lock.packages)
    .filter(([path, { license = 'no license field' }]) => {
      const font = license === 'OFL-1.1' && path.startsWith('node_modules/@fontsource')
      return path !== '' && !font && !ALLOWED.includes(license)
    })
    .map(([path, { license }]) => `${path}: ${license}`)
  assert.deepEqual(outside, [])
})
