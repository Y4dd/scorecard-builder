import { once } from 'node:events'
import { createServer } from 'node:net'
import { expect, firefox, type Page, test } from '@playwright/test'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { largeTeam } from './fixtures.ts'
import { fontsReady } from './helpers.ts'

// Paper sizes in centimetres, and in the points a PDF uses.
const PAPERS = [
  { format: 'Letter', width: 21.59, height: 27.94, points: [612, 792] },
  { format: 'A4', width: 21, height: 29.7, points: [595, 842] },
]

/** Ten people on five measures, with different bonuses and everything on the page that can be there. */
const own: Scenario = {
  ...largeTeam(10),
  plans: [
    {
      id: 'old',
      name: 'Bonus on renewals',
      type: 'threshold',
      measureId: 'revenue',
      threshold: 185_000,
      payoutCents: 150_000,
    },
    { id: 'new', name: 'New scorecard', type: 'scorecard', minScore: 50, capPercent: 120 },
  ],
  comparePlanIds: ['old', 'new'],
}
own.measures = own.measures.map((one) => ({ ...one, countsVolume: one.id === 'revenue' }))

for (const [paper, team, prepare] of PAPERS.flatMap((paper) => [
  [paper, 'the sample', fullestPage] as const,
  [paper, 'an own team of ten', ownTeam] as const,
])) {
  test(`${team} prints on one ${paper.format} page`, async ({ page, baseURL, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no automated way to print')
    // It starts a Firefox of its own, and on a busy PC that alone can take most of the usual 30 seconds.
    test.slow(browserName === 'firefox')
    let pdf: Buffer
    if (browserName === 'firefox') {
      pdf = await firefoxPdf(baseURL as string, paper, prepare)
    } else {
      await page.goto('/')
      await prepare(page)
      // Stands in for CI's Linux, which draws text wider than Windows: it once made a second page.
      await page.evaluate(() => {
        document.body.style.letterSpacing = '0.1px'
      })
      pdf = await page.pdf({ format: paper.format })
    }
    const text = pdf.toString('latin1')
    expect(text.match(/\/Type\s*\/Page(?![a-z])/g)).toHaveLength(1)
    const box = text
      .match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/)
      ?.slice(1)
      .map(Number)
    expect(box?.map((side, i) => Math.abs(side - paper.points[i]) < 1.5)).toEqual([true, true])
  })
}

/** Weights that put the most marks on the sample, five, and give most totals four decimals. */
async function fullestPage(page: Page) {
  await fontsReady(page)
  await page.getByRole('slider').nth(0).fill('520')
  await page.getByRole('slider').nth(1).fill('10')
  await expect(page.locator('.mark')).toHaveCount(5)
}

async function ownTeam(page: Page) {
  await page.evaluate(
    ([key, team]) => localStorage.setItem(key, team),
    [TEAM_KEY, JSON.stringify(own)],
  )
  await page.reload()
  await fontsReady(page)
  await expect(page.locator('.person')).toHaveCount(10)
  await expect(page.locator('.volume')).toBeVisible()
}

/**
 * Playwright makes PDFs only in Chromium, but Firefox prints to PDF over WebDriver BiDi, and one
 * Firefox can take both. Playwright still starts and stops it, so none is left running.
 */
async function firefoxPdf(
  url: string,
  paper: { width: number; height: number },
  prepare: typeof ownTeam,
): Promise<Buffer> {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address() as { port: number }
  probe.close()

  const browser = await firefox.launch({ args: [`--remote-debugging-port=${port}`] })
  try {
    // In Playwright's Firefox, BiDi hangs until a page is open, and when asked to open one itself.
    const page = await browser.newPage()
    await page.goto(url)
    await prepare(page)
    const socket = new WebSocket(`ws://127.0.0.1:${port}/session`)
    await once(socket, 'open')
    let id = 0
    const send = async (method: string, params: object) => {
      // Nothing here subscribes to events, so the next message is always the answer.
      const answered = once(socket, 'message')
      socket.send(JSON.stringify({ id: ++id, method, params }))
      const [event] = await answered
      const { result, message } = JSON.parse(event.data)
      if (!result) throw new Error(`${method}: ${message}`)
      return result
    }
    await send('session.new', { capabilities: {} })
    const { contexts } = await send('browsingContext.getTree', {})
    const app = contexts.find((context: { url: string }) => context.url.startsWith(url))
    if (!app) throw new Error('Firefox does not list the page Playwright opened')
    const { data } = await send('browsingContext.print', {
      context: app.context,
      page: { width: paper.width, height: paper.height },
    })
    return Buffer.from(data, 'base64')
  } finally {
    await browser.close()
  }
}
