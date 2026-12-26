// What the accessibility engine can't see (docs/decisions/phase-0.md, P0-T6 and P0-T7): contrast in
// the chart, the slider and the focus outline. Also that a narrow phone doesn't scroll sideways.
import { expect, test } from '@playwright/test'
import { teamCopy } from '../src/copy/team.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import { fontsReady, moveSlider, placeScenario } from './helpers.ts'

/** Contrast by WCAG's formula, from colors written as #rgb, #rrggbb or rgb(). */
function contrast(...colors: [string, string]) {
  const [dark, light] = colors.map(luminance).sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

function luminance(color: string) {
  const hex = color.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3').match(/[\da-f]{2}/gi)
  const parts = color.startsWith('#') ? hex?.map((part) => Number.parseInt(part, 16)) : rgb(color)
  if (parts?.length !== 3) throw new Error(`Not a plain color: ${color}`)
  const [r, g, b] = parts.map((part) => {
    const share = part / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const rgb = (color: string) =>
  color
    .match(/^rgb\((\d+), (\d+), (\d+)\)$/)
    ?.slice(1)
    .map(Number)

test('the contrast sum is right', () => {
  expect(contrast('#000', 'rgb(255, 255, 255)')).toBeCloseTo(21)
  expect(contrast('#767676', '#fff')).toBeCloseTo(4.54, 2)
  expect(() => contrast('transparent', '#fff')).toThrow()
})

test('bars, chart text, sliders and focus stand out', async ({ page }) => {
  await page.goto('./')
  await fontsReady(page)
  const { bars, chartText, pageText, token } = await page.evaluate(() => {
    const style = (selector: string) => {
      const element = document.querySelector(selector)
      if (!element) throw new Error(`Nothing matches ${selector}`)
      return getComputedStyle(element)
    }
    const names = 'ground panel focus fill track-edge thumb thumb-edge header header-ink edge'
    const root = getComputedStyle(document.documentElement)
    return {
      bars: [0, 1].map((plan) => {
        const { fill, stroke } = style(`.person .bar-${plan}`)
        return { fill, outer: stroke === 'none' ? fill : stroke }
      }),
      chartText: [...document.querySelectorAll('.chart text')].map(
        (text) => getComputedStyle(text).fill,
      ),
      pageText: style('body').color,
      token: Object.fromEntries(
        names.split(' ').map((name) => [name, root.getPropertyValue(`--${name}`).trim()]),
      ),
    }
  })
  const or = (color: string, behind: string) => (color === 'transparent' ? behind : color)
  const panel = or(token.panel, token.ground)
  // The thumb's outer ring, or the thumb itself if the ring blends into the panel.
  const ring = token['thumb-edge'].match(/#\w+/)?.[0] ?? token.thumb

  // Every name, amount and axis label is the page's own text color, a pair the engine checks.
  expect(new Set(chartText)).toEqual(new Set([pageText]))

  // 3:1 is WCAG's minimum for graphics and controls (1.4.11).
  const pairs: Record<string, number> = {
    'Plan A’s bar on the page': contrast(bars[0].outer, token.ground),
    'Plan B’s bar on the page': contrast(bars[1].outer, token.ground),
    'the two bars': contrast(bars[0].fill, bars[1].fill),
    'the filled track': contrast(token.fill, panel),
    'the rest of the track': contrast(token['track-edge'], panel),
    'the thumb': Math.max(contrast(ring, panel), contrast(token.thumb, panel)),
    'the focus outline on the page': contrast(token.focus, token.ground),
    'the focus outline on the panel': contrast(token.focus, panel),
    'the header’s focus outline': contrast(token['header-ink'], token.header),
    'a field’s border on the page': contrast(token.edge, token.ground),
  }
  expect(Object.entries(pairs).filter(([, ratio]) => ratio < 3)).toEqual([])
})

test('focus stands out in a question asked from the header', async ({ page, baseURL }) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, sampleScenario)
  await page.goto('./#sample')
  await page.getByRole('button', { name: teamCopy.makeMine }).press('Enter')
  const { outline, style, behind } = await page.evaluate(() => {
    const focused = document.querySelector('dialog :focus-visible')
    if (!focused) throw new Error('Nothing in the question shows the focus')
    const { outlineColor, outlineStyle } = getComputedStyle(focused)
    const dialog = getComputedStyle(focused.closest('dialog') as HTMLElement)
    return { outline: outlineColor, style: outlineStyle, behind: dialog.backgroundColor }
  })
  expect(style).toBe('solid')
  expect(contrast(outline, behind)).toBeGreaterThanOrEqual(3)
})

test('nothing runs off the side of a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./')
  await fontsReady(page)
  // Weights that give most totals four decimals, so the table is at its widest.
  await moveSlider(page, 'Tickets closed', 52)
  await moveSlider(page, 'Solved first time', 1)
  await expect(page.locator('.weight span').first()).toHaveText('67.7%')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
})
