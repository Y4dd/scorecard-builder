// Payouts redone by hand. Nothing here uses the app's own logic: every figure is read off the page, and
// the sums are done on whole numbers, as on paper. It works for any team whose measures count at most 120
// and whose measures and plans have no digits in their names.
import { expect, type Page } from '@playwright/test'
import { readPayouts } from './helpers.ts'

export async function openEveryone(page: Page, count: number) {
  const buttons = page.locator('.payouts tbody th').getByRole('button')
  await expect(buttons).toHaveCount(count)
  for (const button of await buttons.all()) await button.click()
  await expect(page.locator('.working')).toHaveCount(count)
}

/** What is written in one place of each opened person's working, a list per person, as in the table. */
const read = (page: Page, selector: string) =>
  page
    .locator('.working')
    .evaluateAll(
      (rows, inside) =>
        rows.map((row) => [...row.querySelectorAll(inside)].map((el) => el.textContent ?? '')),
      selector,
    )

/** The figures in a text, as whole hundred-millionths. */
const figures = (text: string) =>
  (
    text
      .replaceAll(',', '')
      .replaceAll('−$', '−')
      .match(/−?\d+(\.\d+)?/g) ?? []
  ).map((figure) => {
    const [whole, fraction = ''] = figure.replace('−', '').split('.')
    return BigInt(whole + fraction.padEnd(8, '0')) * (figure.startsWith('−') ? -1n : 1n)
  })
const ONE = 10n ** 8n

const least = (a: bigint, b: bigint) => (a < b ? a : b)
const sum = (all: bigint[]) => all.reduce((a, b) => a + b, 0n)

/** One figure divided by another, rounded to this many decimals, halves away from zero. */
function divide(top: bigint, bottom: bigint, decimals: number) {
  const step = 10n ** BigInt(8 - decimals)
  const size = (n: bigint) => (n < 0n ? -n : n)
  const [n, d] = [size(top) * ONE, size(bottom) * step]
  const rounded = ((2n * n + d) / (2n * d)) * step
  return top < 0n === bottom < 0n ? rounded : -rounded
}

/** What a plan pays someone by its rule, and the figures its sum must show, both from its sentence. */
function payByRule(rule: string, sumShown: string, results: Map<string, bigint>, total: bigint) {
  const shown = figures(sumShown)
  const threshold = / pays (.*) when (.*) is (.*) or (more|less), and nothing /.exec(rule)
  if (threshold) {
    const [amount, line] = [figures(threshold[1])[0], figures(threshold[3])[0]]
    const result = results.get(threshold[2])
    if (result === undefined) throw new Error(`No result for ${threshold[2]}`)
    const pay = (threshold[4] === 'more' ? result >= line : result <= line) ? amount : 0n
    return { pay, shows: [result, line, pay] }
  }
  const card =
    / percentage of (.*), up to an? (.*)% cap(?:, and nothing below a minimum of (.*))?\.$/
  const found = card.exec(rule)
  if (found) {
    const [cap, minimum] = [figures(found[2])[0], found[3] ? figures(found[3])[0] : 0n]
    if (total < minimum) return { pay: 0n, shows: [total, minimum, 0n] }
    const over = total > cap
    // With different bonuses, the sentence has none, and each person's is in their own sum.
    const bonus = figures(found[1])[0] ?? shown[over ? 2 : 0]
    const pay = divide(bonus * least(total, cap), 100n * ONE * ONE, 2)
    return { pay, shows: over ? [total, cap, bonus, cap, pay] : [bonus, total, pay] }
  }
  expect(rule).toMatch(/ is what each person was paid, as entered\.$/)
  expect(sumShown).toMatch(/, as entered$/)
  return { pay: shown[0], shows: shown.slice(0, 1) }
}

/** Redoes everyone's three steps from the page alone, checking each figure that is shown. */
export async function redoByHand(page: Page, people: readonly string[]) {
  const weights = figures((await page.locator('.weight span').allTextContents()).join(' '))
  expect(sum(weights)).toBe(100n * ONE)
  const rulesShown = await page.locator('.compare .rule').allTextContents()
  const table = await readPayouts(page)
  const rows = table.slice(0, -1)
  expect(rows.map(([name]) => name).sort()).toEqual([...people].sort())
  const [measures, sums, totals, plans] = await Promise.all([
    read(page, 'li:nth-child(1) .sum > :first-child'),
    read(page, 'li:nth-child(1) .sum > :last-child'),
    read(page, 'li:nth-child(2) p'),
    read(page, 'li:nth-child(3) .sum > :last-child'),
  ])
  const pays: bigint[][] = []

  for (const [i, [name, shownTotal, ...shownPay]] of rows.entries()) {
    const results = new Map<string, bigint>()
    const scores = measures[i].map((line, m) => {
      const [result, baseline, goal] = figures(line)
      results.set(line.slice(0, line.indexOf(': ')), result)
      const lower = goal < baseline
      const raw = divide((result - baseline) * 100n, goal - baseline, 4)
      expect(figures(sums[i][m]).slice(0, 6), `${name}: ${line}`).toEqual([
        ...(lower ? [baseline, result, baseline, goal] : [result, baseline, goal, baseline]),
        100n * ONE,
        raw,
      ])
      const limits = sums[i][m].split(', ').slice(1).join(', ')
      if (raw > 120n * ONE) {
        expect(limits).toBe('capped at 120')
        return 120n * ONE
      }
      const short = lower ? result > baseline : result < baseline
      expect(limits).toBe(short ? `${lower ? 'above' : 'below'} the baseline, so 0` : '')
      return short ? 0n : raw
    })

    const total = divide(sum(scores.map((score, m) => score * weights[m])), 100n * ONE * ONE, 4)
    expect(totals[i], name).toHaveLength(1)
    expect(figures(totals[i][0]), `${name}: ${totals[i][0]}`).toEqual([
      ...scores.flatMap((score, m) => [score, weights[m]]),
      total,
    ])
    expect(figures(shownTotal ?? '')).toEqual([total])

    const both = rulesShown.map((rule, plan) => payByRule(rule, plans[i][plan], results, total))
    const pay = both.map((one) => one.pay)
    expect(plans[i].map(figures), `${name}: ${plans[i]}`).toEqual(both.map((one) => one.shows))
    expect(shownPay.map((text) => figures(text ?? '')[0])).toEqual([...pay, pay[1] - pay[0]])
    pays.push(pay)
  }

  const costs = [0, 1].map((plan) => sum(pays.map((pay) => pay[plan])))
  expect(
    table
      .at(-1)
      ?.slice(2)
      .map((text) => figures(text ?? '')[0]),
  ).toEqual([...costs, costs[1] - costs[0]])
}
