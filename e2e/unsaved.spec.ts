// What isn't saved, and why, stays in sight wherever the page is scrolled to, and covers nothing in use.
import { expect, type Page, test } from '@playwright/test'
import { navCopy, privacy } from '../src/copy/app.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { teamCopy } from '../src/copy/team.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { largeTeam } from './fixtures.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  moveSlider,
  placeScenario,
  sideways,
  typeInCell,
} from './helpers.ts'

const team = largeTeam(30)
const [, wait] = team.measures
const cell = (page: Page, place: number, column: string) =>
  page.getByLabel(`${team.performers[place - 1].name}, ${column}`, { exact: true })
const line = (page: Page) => page.getByRole('region', { name: teamCopy.label })
const state = (page: Page) => line(page).getByRole('status')
/** The same words, while that line is out of sight. */
const inSight = (page: Page) => page.locator('.in-sight')
const storedTeam = async (page: Page): Promise<Scenario> =>
  JSON.parse((await page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)) ?? '')

const open = async (page: Page, baseURL: string | undefined, screen: string, size: Size) => {
  await page.setViewportSize({ width: size.width, height: size.height })
  await placeScenario(page, baseURL as string, TEAM_KEY, team)
  await page.goto(`./#${screen}`)
  await fontsReady(page)
  if (size.large) await enlarge(page)
}
interface Size {
  name: string
  width: number
  height: number
  large?: boolean
}
const laptop: Size = { name: 'on a laptop', width: 1366, height: 650 }
const phone: Size = { name: 'on a phone', width: 375, height: 812 }
const sizes = [laptop, phone, { ...laptop, name: 'with large text', large: true }]

/** What has the focus is in the window, with nothing that stays in view over it. Playwright's WebKit can leave its
 * edge outside, also while everything is saved. */
const isClear = (page: Page, covers: string) =>
  page.evaluate(async (covers) => {
    // The line comes a frame after the page has scrolled, and the page makes room in the next.
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    const { top, bottom } = (document.activeElement as Element).getBoundingClientRect()
    const over = [...document.querySelectorAll(covers)].some((el) => {
      const cover = el.getBoundingClientRect()
      return cover.top < bottom - 1 && cover.bottom > top + 1
    })
    return !over && bottom > 0 && top < innerHeight
  }, covers)
const expectClear = (page: Page, what: string, covers = '.in-sight, .fits thead th') =>
  expect.poll(() => isClear(page, covers), { message: what }).toBe(true)

/** From now on, the browser has no room to save in, until `makeRoom`. */
const fill = (page: Page) =>
  page.evaluate(() => {
    const { setItem } = Storage.prototype
    Object.assign(window, { makeRoom: () => Object.assign(Storage.prototype, { setItem }) })
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })

for (const size of sizes) {
  test.describe(size.name, () => {
    test('far down the people, typing that isn’t saved says so, and why', async ({
      page,
      baseURL,
    }) => {
      await open(page, baseURL, 'people', size)
      const field = cell(page, 20, wait.name)
      await typeInCell(page, `${team.performers[19].name}, ${wait.name}`, '31')
      await expect(state(page)).toHaveText(teamCopy.saved)
      await expect(state(page)).not.toBeInViewport()
      await expect(inSight(page)).toHaveCount(0)

      // Off the edges: on a phone the line at the top grows by two lines, and WebKit doesn't scroll along.
      await field.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await field.fill('3o')
      await expect(inSight(page)).toBeInViewport({ ratio: 1 })
      await expect(inSight(page)).toHaveText(
        `${teamCopy.notYet} ${team.performers[19].name}, ${wait.name}: the result must be a number.`,
      )
      await expect(state(page)).toHaveText(await inSight(page).innerText())
      await expect(field).toBeFocused()
      await expectClear(page, 'the field in use')
      expect(await sideways(page)).toBe(0)
      expect(await accessibilityProblems(page)).toEqual([])
      await page.emulateMedia({ media: 'print' })
      await expect(inSight(page)).toBeHidden()
      await page.emulateMedia({ media: 'screen' })

      // Once, not twice, where the line itself is in sight.
      await page.evaluate(() => scrollTo(0, 0))
      await expect(state(page)).toBeInViewport({ ratio: 1 })
      await expect(inSight(page)).toHaveCount(0)
      const toEnd = () => page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
      await toEnd()
      await expect(inSight(page)).toBeInViewport({ ratio: 1 })
      await toEnd()
      const [end, over] = [page.locator('footer').getByText(privacy), inSight(page)]
      const [last, words] = [await end.boundingBox(), await over.boundingBox()]
      if (!last || !words) throw new Error('not on the page')
      const apart = last.y + last.height <= words.y || last.y >= words.y + words.height
      expect(apart, 'the end of the page').toBe(true)

      await field.fill('30')
      await expect(inSight(page)).toHaveCount(0)
    })

    test('no field is under it, wherever the keys lead', async ({ page, baseURL }) => {
      await open(page, baseURL, 'people', size)
      await typeInCell(page, `${team.performers[3].name}, ${wait.name}`, 'x')
      await cell(page, 5, wait.name).focus()
      for (const [key, times] of [
        ['Enter', 14],
        ['Tab', 24],
        ['Shift+Enter', 8],
        ['Shift+Tab', 24],
      ] as const) {
        for (let i = 1; i <= times; i++) {
          await page.keyboard.press(key)
          if (i % 2 === 0) await expectClear(page, `${key}, ${i} times`)
        }
      }
      await expect(inSight(page)).toHaveCount(1)
      await page.getByRole('button', { name: peopleCopy.add, exact: true }).click()
      await expect(page.getByLabel(peopleCopy.nameField(31), { exact: true })).toBeFocused()
      await expectClear(page, 'the new person')
    })

    test('nor the one it comes over while somebody types', async ({ page, baseURL }) => {
      await open(page, baseURL, 'people', size)
      const field = cell(page, 15, wait.name)
      /** Right at an edge of the window. */
      const place = (edge: 'start' | 'end') =>
        field.evaluate((el: HTMLInputElement, edge) => {
          el.style.scrollMargin = '0'
          document.documentElement.style.scrollPadding = '0'
          el.scrollIntoView({ block: edge })
          el.style.scrollMargin = document.documentElement.style.scrollPadding = ''
        }, edge)
      await field.focus()
      for (const edge of ['start', 'end'] as const) {
        await field.fill('30')
        await expect(inSight(page)).toHaveCount(0)
        await place(edge)
        await page.keyboard.type('x')
        await expect(inSight(page)).toBeVisible()
        await expectClear(page, `it comes, ${edge}`, '.in-sight')
        // Scrolled there by hand, with the line in sight already.
        await place(edge)
        await page.keyboard.type('y')
        await expectClear(page, `typed on, ${edge}`, '.in-sight')
        await field.selectText()
      }
    })

    for (const screen of ['measures', 'plans'] as const) {
      test(`nothing is under it by keyboard on ${screen}`, async ({ page, baseURL }) => {
        await open(page, baseURL, screen, size)
        const labels = { measures: measuresCopy.goal, plans: plansCopy.cap }
        const field = page.getByLabel(labels[screen], { exact: true }).last()
        await field.fill('x')
        await field.press('Tab')
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
        await expect(inSight(page)).toBeVisible()
        let seen = 0
        for (const key of ['Tab', 'Shift+Tab']) {
          await page.getByLabel(teamCopy.name).focus()
          for (let i = 1; i <= 45; i++) {
            await page.keyboard.press(key)
            // Past the last or the first, the focus is the browser's own.
            if (await page.evaluate(() => document.activeElement === document.body)) break
            await expectClear(page, `${key}, ${i} times`)
            seen += await inSight(page).count()
          }
        }
        expect(seen, 'reached while it was in sight').toBeGreaterThan(0)
      })
    }
  })
}

test('the page moves only for a field that is under it', async ({ page, baseURL }) => {
  await open(page, baseURL, 'people', laptop)
  const field = cell(page, 15, wait.name)
  await field.focus()
  // Close under the headings, where a field that gets the focus from the keyboard would have more room.
  await field.evaluate((el) => {
    const heading = document.querySelector('.people-grid thead th') as Element
    el.scrollIntoView({ block: 'center' }) // so that the headings are at the top of the window
    scrollBy(0, el.getBoundingClientRect().top - heading.getBoundingClientRect().bottom - 8)
  })
  const at = await page.evaluate(() => scrollY)
  await page.keyboard.type('xy')
  await expect(inSight(page)).toBeVisible()
  await expectClear(page, 'the field in use')
  expect(await page.evaluate(() => scrollY)).toBe(at)
})

test('Compare is as it was left, however long a key is held on the way back', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, 'compare', laptop)
  await page.evaluate(() => scrollTo(0, 700))
  const link = (name: string) => page.getByRole('link', { name, exact: true })
  await page.evaluate(() => {
    location.hash = 'people'
  })
  await typeInCell(page, `${team.performers[0].name}, ${wait.name}`, 'x')
  await link(navCopy.screens.compare).press('Enter', { delay: 300 })
  expect(await page.evaluate(() => scrollY)).toBe(700)
  await expect(inSight(page)).toBeVisible()
})

test('beside the table, it leaves the sliders and the way to apply them clear', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, 'compare', laptop)
  await fill(page)
  await page.locator('.payouts tbody').nth(12).scrollIntoViewIfNeeded()
  await moveSlider(page, wait.name, 60)
  const apply = page.getByRole('button', { name: weightsCopy.apply, exact: true })
  await apply.click()
  await expect(inSight(page)).toContainText(teamCopy.failed)
  const top = (await inSight(page).boundingBox())?.y ?? 0
  for (const part of [...(await page.getByRole('slider').all()), page.locator('.apply')]) {
    const box = await part.boundingBox()
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(top)
  }

  const retry = inSight(page).getByRole('button', { name: teamCopy.retry })
  await page.evaluate(() => (window as unknown as { makeRoom: () => void }).makeRoom())
  await retry.click()
  await expect(inSight(page)).toHaveCount(0)
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await storedTeam(page)).measures[1].weightTenths).toBe(600)
})

test('a question about another tab is answered where it is seen, and the field stays in use', async ({
  page,
  baseURL,
  context,
}) => {
  await open(page, baseURL, 'people', laptop)
  const field = cell(page, 20, wait.name)
  await field.scrollIntoViewIfNeeded()
  await field.fill('33')
  const other = await context.newPage()
  await other.goto('./#people')
  await typeInCell(other, teamCopy.name, 'From the other tab')
  await expect(inSight(page)).toContainText(teamCopy.conflict)
  await inSight(page).getByRole('button', { name: teamCopy.keepThis }).click()
  await expect(inSight(page)).toHaveCount(0)
  await expect(field).toBeFocused()
  const { name, results } = await storedTeam(page)
  expect(name).toBe(team.name)
  expect(results).toContainEqual({ performerId: 'person-20', measureId: wait.id, value: 33 })
  await page.getByRole('link', { name: navCopy.screens.compare, exact: true }).click()
  await expect(state(page)).toHaveText(teamCopy.saved)
})
