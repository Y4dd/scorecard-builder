// Opens the built page in real Safari, which Playwright can't drive. macOS only (it needs
// SafariDriver). Run `npm run build` first, then: node e2e/safari.mts
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { preview } from 'vite'

/** One WebDriver command (https://www.w3.org/TR/webdriver2/), giving back its value. */
async function command(method: 'GET' | 'POST' | 'DELETE', path: string, body?: object) {
  const response = await fetch(`http://127.0.0.1:4444${path}`, {
    method,
    body: body ? JSON.stringify(body) : null,
    signal: AbortSignal.timeout(60_000),
  })
  const { value } = await response.json()
  if (!response.ok) throw new Error(`${method} ${path}: ${value.error}: ${value.message}`)
  return value
}

const server = await preview({ preview: { host: '127.0.0.1', port: 4300, strictPort: true } })
const driver = spawn('safaridriver', ['-p', '4444'], { stdio: 'inherit' })
try {
  for (let tries = 0; ; tries++) {
    try {
      await command('GET', '/status')
      break
    } catch (error) {
      if (tries === 150) throw error
      await wait(200)
    }
  }
  const capabilities = { alwaysMatch: { browserName: 'safari' } }
  // shortcut: a fresh machine sometimes misses SafariDriver's 30-second limit here (1 of 36), re-run
  // the job by hand; upgrade if releases get frequent (docs/decisions/phase-0.md).
  const { sessionId } = await command('POST', '/session', { capabilities })
  const session = `/session/${sessionId}`
  try {
    await command('POST', `${session}/url`, { url: 'about:blank' })
    const blank = await command('GET', `${session}/screenshot`)
    await command('POST', `${session}/url`, { url: server.resolvedUrls?.local[0] })
    const app = await command('POST', `${session}/element`, {
      using: 'css selector',
      value: '#app',
    })
    const [id] = Object.values(app)
    assert.ok(await command('GET', `${session}/element/${id}/text`), 'the app rendered no text')
    // Safari 27.2 on GitHub's macOS 26 image loads a page but never draws it, so the text isn't
    // enough: https://github.com/actions/runner-images/issues/15474
    const shot = await command('GET', `${session}/screenshot`)
    assert.ok(shot !== blank, 'Safari loaded the page but drew nothing')
    console.log('Safari loaded and drew the page')
  } finally {
    await command('DELETE', session)
  }
} finally {
  driver.kill()
  await server.close()
}
