import assert from 'node:assert/strict'
import { it } from 'node:test'
import { type Run, refusal } from './ci-passed.mts'

const sha = 'a'.repeat(40)
const passed: Run = {
  head_sha: sha,
  head_branch: 'main',
  event: 'push',
  status: 'completed',
  conclusion: 'success',
}

it('allows a commit whose CI passed on main', () => {
  assert.equal(refusal(sha, [passed]), null)
})

it('refuses a commit with no run, a failed run or an unfinished one', () => {
  assert.match(refusal(sha, []) ?? '', /no CI run/)
  assert.match(refusal(sha, [{ ...passed, conclusion: 'failure' }]) ?? '', /failure/)
  const running = { ...passed, status: 'in_progress', conclusion: null }
  assert.match(refusal(sha, [running]) ?? '', /in_progress/)
})

it('ignores runs for another commit, another branch or a pull request', () => {
  const others = [
    { ...passed, head_sha: 'b'.repeat(40) },
    { ...passed, head_branch: 'side' },
    { ...passed, event: 'pull_request' },
  ]
  assert.match(refusal(sha, others) ?? '', /no CI run/)
})
