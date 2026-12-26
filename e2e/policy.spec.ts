// The built page's policy (vite.config.ts) against requests planted by the test. The other origin
// is a server in the test itself, so nothing leaves this computer.
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, type Page, test } from '@playwright/test'

const QUIET = ['fetch', 'beacon', 'image']
const got: string[] = []
const other = createServer((request, response) => {
  got.push((request.url ?? '').slice(1))
  response.end()
})

/** Starts a server on a free port and gives its address. */
async function address(server: Server) {
  await once(server.listen(0, '127.0.0.1'), 'listening')
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

let to: string
test.beforeAll(async () => {
  to = await address(other)
})
test.beforeEach(() => {
  got.length = 0
})
test.afterAll(() => {
  other.close()
  other.closeAllConnections()
})

const plant = (page: Page, kinds: string[]) =>
  page.evaluate(
    ([to, ...kinds]) => {
      const send: Record<string, () => void> = {
        fetch: () => fetch(`${to}/fetch`, { mode: 'no-cors' }).catch(() => {}),
        beacon: () => navigator.sendBeacon(`${to}/beacon`, 'pay'),
        image: () => {
          new Image().src = `${to}/image`
        },
        form: () => {
          const form = document.createElement('form')
          form.method = 'post'
          form.action = `${to}/form`
          document.body.append(form)
          form.submit()
        },
      }
      for (const kind of kinds) {
        // Firefox throws when the policy stops a form. The rest must still be tried.
        try {
          send[kind]()
        } catch {}
      }
    },
    [to, ...kinds],
  )

test('no planted request gets out', async ({ page }) => {
  await page.goto('./')
  await plant(page, [...QUIET, 'form'])
  // Without the policy they arrive within milliseconds (the next test).
  await page.waitForTimeout(1000)
  expect(got).toEqual([])
})

test('without the policy they all get out, so the test above can fail', async ({
  page,
  baseURL,
}) => {
  // The same built page without its policy tag. Playwright can't do this evenly: its bypassCSP still
  // blocks a fetch and a beacon in WebKit, and Chromium keeps a page changed by page.route away from
  // local servers.
  const open = createServer(async (request, response) => {
    const file = await fetch(new URL(request.url ?? '', baseURL))
    response.setHeader('content-type', file.headers.get('content-type') ?? '')
    response.end(
      (await file.text()).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''),
    )
  })
  try {
    await page.goto(new URL(new URL(baseURL as string).pathname, await address(open)).href)
    await expect(page.getByRole('table').first()).toBeVisible()
    await plant(page, QUIET)
    await expect.poll(() => [...got].sort()).toEqual([...QUIET].sort())
    // Last, because it leaves the page.
    await plant(page, ['form'])
    await expect.poll(() => got).toContain('form')
  } finally {
    open.close()
    open.closeAllConnections()
  }
})

test('a file export still works under the policy', async ({ page }, testInfo) => {
  await page.goto('./')
  const download = page.waitForEvent('download')
  await page.evaluate(() => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['{"a":1}'], { type: 'application/json' }))
    link.download = 'export.json'
    link.click()
  })
  const file = testInfo.outputPath('export.json')
  await (await download).saveAs(file)
  expect(await readFile(file, 'utf8')).toBe('{"a":1}')
})
