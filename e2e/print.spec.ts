import { once } from 'node:events'
import { createServer } from 'node:net'
import { expect, firefox, type Page, test } from '@playwright/test'
import { chooseTheme, themes } from './helpers.ts'

// Paper sizes in centimetres, and in the points a PDF uses.
const PAPERS = [
  { format: 'Letter', width: 21.59, height: 27.94, points: [612, 792] },
  { format: 'A4', width: 21, height: 29.7, points: [595, 842] },
]

for (const [paper, theme] of PAPERS.flatMap((paper) =>
  themes.map((theme) => [paper, theme] as const),
)) {
  test(`${theme}: prints on one ${paper.format} page`, async ({ page, baseURL, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no automated way to print')
    let pdf: Buffer
    if (browserName === 'firefox') {
      pdf = await firefoxPdf(baseURL as string, theme, paper)
    } else {
      await page.goto('/')
      await fullestPage(page, theme)
      // CI's Linux once printed Plain on two pages and Windows on one. Text this much wider did it here.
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
async function fullestPage(page: Page, theme: string) {
  await chooseTheme(page, theme)
  await page.getByRole('slider').nth(0).fill('520')
  await page.getByRole('slider').nth(1).fill('10')
  await expect(page.locator('.mark')).toHaveCount(5)
}

/**
 * Playwright makes PDFs only in Chromium, but Firefox prints to PDF over WebDriver BiDi, and one
 * Firefox can take both. Playwright still starts and stops it, so none is left running.
 */
async function firefoxPdf(
  url: string,
  theme: string,
  paper: { width: number; height: number },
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
    await fullestPage(page, theme)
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
