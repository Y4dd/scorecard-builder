import { once } from 'node:events'
import { createServer } from 'node:net'
import { expect, firefox, type Page, test } from '@playwright/test'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { compareCopy, periodInFull } from '../src/copy/compare.ts'
import { summaryCopy } from '../src/copy/summary.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { fullTeam } from './fixtures.ts'
import { fontsReady, moveSlider } from './helpers.ts'

// Paper sizes in centimetres, and in the points a PDF uses.
const PAPERS = [
  { format: 'Letter', width: 21.59, height: 27.94, points: [612, 792] },
  { format: 'A4', width: 21, height: 29.7, points: [595, 842] },
]
type Paper = (typeof PAPERS)[number]

/** A page of a PDF: its size, and its text line by line from the top, each with how far up it stands. */
interface Printed {
  size: number[]
  lines: { text: string; up: number }[]
}

for (const paper of PAPERS) {
  test(`ten people print on one ${paper.format} page, from Compare and from the Summary`, async ({
    page,
    baseURL,
    browserName,
  }) => {
    const team = fullTeam(10)
    await printing(page, baseURL as string, browserName, paper, async (page, print) => {
      await store(page, team)
      // Not applied, so the line about what-if weights is there too, and most totals have four decimals.
      await moveSlider(page, 'Net promoter score', 27)
      const [fromCompare, ...more] = await print()
      expect(more).toEqual([])
      const text = fromCompare.lines.map((line) => line.text).join('\n')
      for (const part of [
        team.name,
        `${summaryCopy.notOwn} the names or results of 1 person`,
        summaryCopy.whatIf,
        '9 people lose',
        '1 person is left out',
        'Hong et al., 2018, https://doi.org',
        'Mistakes found in the',
        ...team.performers.map(({ name }) => name),
        'Below the minimum of 50, so $0.00. Largest weighted shortfall: Revenue from renewals (136,500, goal 250,000).',
        compareCopy.cost,
        compareCopy.notice.slice(0, 80),
      ]) {
        expect(text).toContain(part)
      }
      await page.getByRole('link', { name: summaryCopy.title, exact: true }).click()
      await expect(page.getByRole('button', { name: summaryCopy.print })).toBeVisible()
      expect(await print()).toEqual([fromCompare])
    })
  })

  test(`thirty people print on more ${paper.format} pages, with the headings on each`, async ({
    page,
    baseURL,
    browserName,
  }) => {
    const team = fullTeam(30)
    await printing(page, baseURL as string, browserName, paper, async (page, print) => {
      await store(page, team)
      const reasons = await page
        .locator('.sheet .mark')
        .evaluateAll((rows) =>
          rows.map((row) => [row.previousElementSibling?.firstChild?.textContent, row.textContent]),
        )
      expect(reasons.length).toBeGreaterThan(20)
      const pages = await print()
      expect(pages.length).toBeGreaterThan(1)
      const heading = `${compareCopy.person} ${compareCopy.total} ${team.plans.map(({ name }) => name).join(' ')} ${compareCopy.difference}`
      const headings = pages.map(({ lines }) => lines.filter(({ text }) => text === heading).length)
      expect(headings).toEqual(pages.map(() => 1))
      const caption = compareCopy.table(periodInFull(team.period))
      expect(pages[0].lines.map(({ text }) => text)).toContain(caption)

      // Everyone once, and the reason for a loss on the line under them, so on the same page.
      const lines = pages.flatMap((one, page) => one.lines.map((line) => ({ ...line, page })))
      for (const [name, reason] of reasons) {
        const pagesOf = lines.flatMap(({ text, page }, i) =>
          text.startsWith(`${name} `) && lines[i + 1]?.text === reason
            ? [[page, lines[i + 1].page]]
            : [],
        )
        expect(pagesOf, name as string).toHaveLength(1)
        expect(pagesOf[0][0], name as string).toBe(pagesOf[0][1])
      }
      const total = lines.filter(({ text }) => text.startsWith(`${compareCopy.cost} $`))
      expect(total.map(({ page }) => page)).toEqual([pages.length - 1])
      expect(lines.at(-2)?.text).toBe(compareCopy.notice.slice(0, lines.at(-2)?.text.length))
      // Nothing in the margins, where a line would be cut.
      for (const { up } of lines) {
        expect(up).toBeGreaterThan(MARGIN)
        expect(up).toBeLessThan(paper.points[1] - MARGIN)
      }
    })
  })
}

/** 12 millimetres, in points. */
const MARGIN = (12 / 25.4) * 72

async function store(page: Page, team: Scenario) {
  await page.evaluate(
    ([key, team]) => localStorage.setItem(key, team),
    [TEAM_KEY, JSON.stringify(team)],
  )
  await page.reload()
  await fontsReady(page)
  await expect(page.locator('.compare .person')).toHaveCount(team.performers.length - 1)
  // Stands in for CI's Linux, which draws text wider than Windows: it once made a second page.
  await page.evaluate(() => {
    document.body.style.letterSpacing = '0.1px'
  })
}

/**
 * Gives `use` the app's page and a way to print it. Playwright makes PDFs only in Chromium, but Firefox
 * prints to PDF over WebDriver BiDi, and one Firefox can take both. Playwright still starts and stops it,
 * so none is left running.
 */
async function printing(
  page: Page,
  url: string,
  browserName: string,
  paper: Paper,
  use: (page: Page, print: () => Promise<Printed[]>) => Promise<void>,
) {
  test.skip(browserName === 'webkit', 'WebKit has no automated way to print')
  const print = async (pdf: Buffer) => {
    const pages = await readPdf(pdf)
    for (const { size } of pages) {
      const off = size.map((side, i) => Math.abs(side - paper.points[i]))
      expect(Math.max(...off), 'the paper’s size').toBeLessThan(1.5)
    }
    return pages
  }
  if (browserName !== 'firefox') {
    await page.goto('./')
    return use(page, async () => print(await page.pdf({ format: paper.format })))
  }
  // It starts a Firefox of its own, and on a busy PC that alone can take most of the usual 30 seconds.
  test.slow()
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address() as { port: number }
  probe.close()

  const browser = await firefox.launch({ args: [`--remote-debugging-port=${port}`] })
  try {
    // In Playwright's Firefox, BiDi hangs until a page is open, and when asked to open one itself.
    const own = await browser.newPage()
    await own.goto(url)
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
    await use(own, async () => {
      const { contexts } = await send('browsingContext.getTree', {})
      const app = contexts.find((context: { url: string }) => context.url.startsWith(url))
      if (!app) throw new Error('Firefox does not list the page Playwright opened')
      const { data } = await send('browsingContext.print', {
        context: app.context,
        page: { width: paper.width, height: paper.height },
      })
      return print(Buffer.from(data, 'base64'))
    })
  } finally {
    await browser.close()
  }
}

async function readPdf(pdf: Buffer): Promise<Printed[]> {
  const loading = getDocument({ data: new Uint8Array(pdf), verbosity: 0 })
  const document = await loading.promise
  const pages: Printed[] = []
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number)
    const { items } = await page.getTextContent()
    const words = items.flatMap((item) =>
      'str' in item && item.str.trim()
        ? [{ text: item.str, left: item.transform[4], up: item.transform[5] }]
        : [],
    )
    const lines: { up: number; words: typeof words }[] = []
    for (const word of words.sort((a, b) => b.up - a.up)) {
      const line = lines.at(-1)
      if (line && line.up - word.up < 3) line.words.push(word)
      else lines.push({ up: word.up, words: [word] })
    }
    pages.push({
      size: page.view.slice(2),
      lines: lines.map(({ up, words }) => ({
        up,
        text: words
          .sort((a, b) => a.left - b.left)
          .map(({ text }) => text.trim())
          .join(' ')
          .replace(/\s+/g, ' ')
          // Firefox starts a new text at a comma after a name.
          .replace(/ (?=[,.])/g, ''),
      })),
    })
  }
  await loading.destroy()
  return pages
}
