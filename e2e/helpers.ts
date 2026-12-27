// The simulated input (docs/architecture.md): how tests act on the page and read it, as a person
// would. What each one was tried on: docs/decisions/phase-0.md, P0-T6.
import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { compareCopy } from '../src/copy/compare.ts'
import { WEIGHT_UNITS } from '../src/logic/weights.ts'
import type { Scenario } from '../src/types.ts'

/**
 * Puts a scenario in the browser's storage. Call it before `page.goto`. It replaces everything stored
 * and happens once, so what the app saves afterwards survives a reload. (An init script would put the
 * scenario back on every load.)
 */
export const placeScenario = (page: Page, baseURL: string, key: string, scenario: Scenario) =>
  page.context().setStorageState({
    cookies: [],
    origins: [
      {
        origin: new URL(baseURL).origin,
        localStorage: [{ name: key, value: JSON.stringify(scenario) }],
      },
    ],
  })

/** Moves a measure's slider to a whole percentage and lets go. The app rounds any other. */
export const moveSlider = (page: Page, measure: string, percent: number) =>
  page.getByRole('slider', { name: measure, exact: true }).fill(String(percent * WEIGHT_UNITS))

/** By how many pixels the page scrolls sideways. */
export const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Twice the text size, as a reader's own setting gives everything sized in rem. */
export const enlarge = (page: Page) =>
  page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })

/** Waits for the page's font. Call it before measuring anything. */
export const fontsReady = (page: Page) => page.evaluate(() => document.fonts.ready)

/** Types over what is in a cell and leaves it. `label` is the name a screen reader gives the cell. */
export async function typeInCell(within: Page | Locator, label: string, text: string) {
  const cell = within.getByLabel(label, { exact: true })
  await cell.fill(text)
  await cell.press('Tab')
}

/** Clicks a control that opens the file window, and picks a file with this name and text, or these bytes. */
export async function pickFile(control: Locator, name: string, content: string | Buffer) {
  const chooser = control.page().waitForEvent('filechooser')
  await control.click()
  const type = name.endsWith('.csv') ? 'text/csv' : 'application/json'
  await (await chooser).setFiles({ name, mimeType: type, buffer: Buffer.from(content) })
}

const cells = (rows: Element[]) =>
  rows.map((row) => [...row.children].map((cell) => cell.textContent))

/** The payout table as shown, a list of cells per row: each person, then the total cost. */
export const readPayouts = (page: Page) =>
  page
    .locator('.payouts')
    // A person's other rows, such as their marks, come after the first.
    .locator('tbody tr:first-child, tfoot tr')
    .evaluateAll(cells)

/** What each plan costs, a list of cells per plan: its name, last quarter repeated, at goal, at most. */
export const readCosts = (page: Page) =>
  page
    .getByRole('table', { name: compareCopy.cost, exact: true })
    .locator('tbody tr')
    .evaluateAll(cells)

/** The near-misses and high scorers marked in the payout table: whose row it is under, and the words. */
export const readMarks = (page: Page) =>
  page
    .locator('.payouts .mark')
    .evaluateAll((rows) =>
      rows.map((row) => [row.parentElement?.querySelector('th')?.textContent, row.textContent]),
    )

interface Finding {
  ruleId: string
  value: [kind: string, outcome: string]
  message: string
  snippet: string
  path: { dom: string }
}

/**
 * What the accessibility engine finds wrong with the page as it is now, by WCAG 2.2 A and AA. Use:
 * expect(await accessibilityProblems(page)).toEqual([])
 * An empty list doesn't cover everything: it misses contrast in some places, such as inside an SVG
 * (docs/decisions/phase-0.md, P0-T6).
 */
export async function accessibilityProblems(page: Page): Promise<string[]> {
  // Evaluated, not added as a script tag, which the page's own policy blocks.
  const engine = readFileSync('node_modules/accessibility-checker-engine/ace.js', 'utf8')
  const report: { results: Finding[] } = await page.evaluate(
    `${engine}; new ace.Checker().check(document, ['WCAG_2_2'])`,
  )
  // The engine skips text in a color it can't read, and takes such a background for white.
  const unread = await page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .flatMap((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor])
      .filter((color) => !color.startsWith('rgb')),
  )
  // What is behind an open question can't be pressed, but the engine still finds it too close to its buttons.
  const behind = await page.evaluate(
    (paths) =>
      paths.map((path) => {
        const found = document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE)
        const question = document.querySelector('dialog:modal')
        return question !== null && !question.contains(found.singleNodeValue)
      }),
    report.results.map((result) => result.path.dom),
  )
  const problems = report.results
    .filter(({ ruleId, value: [kind, outcome] }, i) => {
      if (behind[i] && ruleId === 'target_spacing_sufficient') return false
      // "Potential" is mostly a reminder to look, given on every styled page. For contrast it is a real
      // doubt, such as pale text on a gradient or text with a shadow.
      const doubt = outcome === 'POTENTIAL' && ruleId === 'text_contrast_sufficient'
      return kind === 'VIOLATION' && (outcome === 'FAIL' || doubt)
    })
    .map(({ ruleId, message, snippet }) => `${ruleId}: ${message} ${snippet}`)
  const unchecked = [...new Set(unread)].map(
    (color) => `contrast not checked: ${color}. Write it as hex, rgb() or hsl() instead`,
  )
  return [...problems, ...unchecked]
}
