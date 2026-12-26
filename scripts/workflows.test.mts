// The release rules (CLAUDE.md, stop rule 5), checked against the workflow files as text.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { it } from 'node:test'

const folder = '.github/workflows/'
const workflows = Object.fromEntries(
  readdirSync(folder).map((file) => [file, readFileSync(folder + file, 'utf8')]),
)

/** The part of the file under `key`, which sits at `indent` spaces. */
function block(text: string, key: string, indent = 0) {
  const pad = ' '.repeat(indent)
  const found = text.match(new RegExp(`^${pad}${key}:\\n((?:${pad} .*\\n|\\n)+)`, 'm'))
  assert.ok(found, `no "${key}:" block`)
  return found[1] ?? ''
}

it('starts a release only by hand', () => {
  const triggers = block(workflows['release.yml'] ?? '', 'on').match(/^ {2}\S.*/gm)
  assert.deepEqual(triggers, ['  workflow_dispatch:'])
})

it('builds and publishes only after the CI check', () => {
  const jobs = block(workflows['release.yml'] ?? '', 'jobs')
  // Either would let a refused commit through.
  assert.doesNotMatch(jobs, /\b(if|continue-on-error):/)
  assert.match(block(jobs, 'gate', 2), /node scripts\/ci-passed\.mts "\$COMMIT"/)
  assert.match(block(jobs, 'build', 2), /needs: gate\n/)
  assert.match(block(jobs, 'deploy', 2), /needs: build\n/)
})

it('gives no other workflow a write permission, so none can publish', () => {
  for (const [file, text] of Object.entries(workflows)) {
    assert.match(text, /^permissions:\n {2}contents: read\n(?! )/m, file)
    if (file !== 'release.yml') assert.doesNotMatch(text, /write/, file)
  }
})

it('pins every action to a commit', () => {
  for (const [file, text] of Object.entries(workflows)) {
    for (const [, action] of text.matchAll(/uses:\s*(\S+)/g)) {
      assert.match(action ?? '', /@[0-9a-f]{40}$/, file)
    }
  }
})
