import { once } from 'node:events'
import { createServer } from 'node:net'
import { expect, firefox, type Page, test } from '@playwright/test'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { navCopy } from '../src/copy/app.ts'
import { compareCopy, periodInFull } from '../src/copy/compare.ts'
import { importCsvCopy } from '../src/copy/importCsv.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { summaryCopy } from '../src/copy/summary.ts'
import { teamCopy } from '../src/copy/team.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { fullTeam, mostlySample } from './fixtures.ts'
import { fontsReady, moveSlider } from './helpers.ts'

// Paper sizes in centimetres, and in the points a PDF uses.
const PAPERS = [
  { format: 'Letter', width: 21.59, height: 27.94, points: [612, 792] },
  { format: 'A4', width: 21, height: 29.7, points: [595, 842] },
]
type Paper = (typeof PAPERS)[number]

/** A page of a PDF: its size, the colors it fills shapes and text with, one after the other, and its text
 * line by line from the top, each with how far up it stands. */
interface Printed {
  size: number[]
  fills: string[]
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
      // Somebody without a name yet, so the line about changes that aren't saved is there.
      await page.getByRole('link', { name: peopleCopy.title, exact: true }).click()
      await page.getByRole('button', { name: peopleCopy.add }).click()
      await page.getByRole('link', { name: navCopy.screens.compare, exact: true }).click()
      // Not applied, so the line about what-if weights is there too, and most totals have four decimals.
      await moveSlider(page, 'Net promoter score', 27)
      const [fromCompare, ...more] = await print()
      expect(more).toEqual([])
      const text = fromCompare.lines.map((line) => line.text).join('\n')
      for (const part of [
        team.name,
        `${summaryCopy.notOwn} the name or results of 1 person and the bonus opportunity of $500`,
        `${summaryCopy.stale} ${teamCopy.stale}`,
        summaryCopy.whatIf,
        '9 people lose',
        '1 person is left out',
        'The total score adds up the scores (0 at the',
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

  test(`the longest list of what is the sample’s leaves one ${paper.format} page`, async ({
    page,
    baseURL,
    browserName,
  }) => {
    await printing(page, baseURL as string, browserName, paper, async (page, print) => {
      await store(page, mostlySample())
      await page.getByRole('link', { name: peopleCopy.title, exact: true }).click()
      await page.getByRole('button', { name: peopleCopy.add }).click()
      await page.getByRole('link', { name: navCopy.screens.compare, exact: true }).click()
      await moveSlider(page, 'Tickets closed', 27)
      const pages = await print()
      const text = pages.map(({ lines }) => lines.map((line) => line.text).join('\n')).join('\n')
      for (const part of [
        'the measures, the names or results of 10 people, and the bonus opportunity of $500',
        summaryCopy.stale,
        summaryCopy.whatIf,
        '1 person is left out',
        'Hong et al., 2018, https://doi.org',
      ]) {
        expect(text).toContain(part)
      }
      expect(pages).toHaveLength(1)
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

test('the screens that are edited print whole, without their buttons', async ({
  page,
  baseURL,
  browserName,
}) => {
  const team = fullTeam(10)
  const measures = team.measures.map((measure) => ({ ...measure, countsVolume: false }))
  await printing(page, baseURL as string, browserName, PAPERS[0], async (page, print) => {
    const open = async (title: string) => {
      await page.getByRole('link', { name: title, exact: true }).click()
      await expect(page.getByRole('heading', { name: title })).toBeFocused()
    }
    const inkIn = (pages: Printed[]) =>
      pages.flatMap(({ fills }) => fills).filter((color) => color === INK).length

    await store(page, { ...team, measures })
    await open(measuresCopy.title)
    const pages = await print()
    await page.getByLabel(measuresCopy.countsVolume).first().check()
    expect(inkIn(await print()), 'the tick').toBeGreaterThan(inkIn(pages))
    const { unit, baseline, goal } = measuresCopy
    const rows = pages.map(({ lines }) => [
      lines.filter(({ text }) => text === `${unit} ${baseline} ${goal}`).length,
      lines.filter(({ text }) => text.startsWith('Results of ')).length,
    ])
    for (const [starts, ends] of rows) expect(ends, 'a row on two pages').toBe(starts)
    expect(rows.reduce((sum, [starts]) => sum + starts, 0)).toBe(measures.length)

    const all = [...pages]
    await open(peopleCopy.title)
    all.push(...(await print()))
    await open(plansCopy.title)
    all.push(...(await print()))
    await open(summaryCopy.title)
    all.push(...(await print()))
    const text = all.flatMap(({ lines }) => lines.map((line) => line.text)).join('\n')
    expect(text).toContain(`${measuresCopy.total} 100%.`)
    expect(text).toContain(plansCopy.kinds.threshold)
    for (const button of ['Add ', peopleCopy.remove, importCsvCopy.file, importCsvCopy.paste]) {
      expect(text).not.toContain(button)
    }
    // As in the empty square, and beside names that stay in view on a screen.
    const colors = new Set(all.flatMap(({ fills }) => fills))
    expect([...colors], 'the sheet’s color').not.toContain(SHEET)
  })
})

/** The colors of the ink and of the sheet, in src/themes/form.css. */
const INK = '#10243f'
const SHEET = '#d9e8f3'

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
    const { fnArray, argsArray } = await page.getOperatorList()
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
      fills: fnArray.flatMap((fn, i) => (fn === OPS.setFillRGBColor ? [argsArray[i][0]] : [])),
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
