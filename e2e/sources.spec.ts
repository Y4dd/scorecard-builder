// The sources page and the links in the footer.
import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { appName, footerCopy, noticesCopy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { freeCopies, type SourceId, sources, sourcesCopy } from '../src/copy/sources.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { accessibilityProblems, fontsReady, moveSlider, readPayouts } from './helpers.ts'

const heading = (page: Page) => page.getByRole('heading', { name: sourcesCopy.title })
const link = (page: Page, name: string) => page.locator('footer').getByRole('link', { name })
const result = (page: Page) => page.locator('.result')

test('the page opens from the footer, and coming back finds everything as it was', async ({
  page,
  baseURL,
}) => {
  await page.goto('./')
  await moveSlider(page, 'Tickets closed', 50)
  await page.getByRole('button', { name: 'Mei Tan', exact: true }).click()
  await page.getByLabel(compareCopy.hideNames).check()
  const payouts = await readPayouts(page)
  const scrolled = () => page.evaluate(() => Math.round(scrollY))

  const expectSources = async () => {
    await expect(heading(page)).toBeVisible()
    await expect(heading(page)).toBeInViewport()
    await expect(result(page)).toBeHidden()
    expect(page.url()).toBe(`${baseURL}#sources`)
    await expect(page).toHaveTitle(`${sourcesCopy.title} · ${appName}`)
    expect(await scrolled()).toBe(0)
  }
  const expectCompare = async (from: number) => {
    await expect(heading(page)).toHaveCount(0)
    await expect(page.locator('.working')).toHaveCount(1)
    expect(await readPayouts(page)).toEqual(payouts)
    await expect(page).toHaveTitle(appName)
    await expect.poll(scrolled).toBe(from)
  }

  await link(page, footerCopy.sources).scrollIntoViewIfNeeded()
  const from = await scrolled()
  expect(from).toBeGreaterThan(0)
  await link(page, footerCopy.sources).click()
  await expectSources()
  await expect(heading(page)).toBeFocused()

  await page.goBack()
  await expectCompare(from)
  await expect(link(page, footerCopy.sources)).toBeFocused()
  await page.goForward()
  await expectSources()
  await page.locator('main').getByRole('link', { name: footerCopy.back }).click()
  await expectCompare(from)
  await link(page, footerCopy.sources).click()
  await expectSources()
  await link(page, footerCopy.back).click()
  await expectCompare(from)
})

test('it opens from a shared link and after a reload', async ({ page }) => {
  await page.goto('./#sources')
  await expect(heading(page)).toBeVisible()
  await page.reload()
  await expect(heading(page)).toBeVisible()
  await expect(result(page)).toBeHidden()
  await link(page, footerCopy.back).click()
  await expect(result(page)).toBeVisible()
  // No link led to the sources, so a keyboard starts at the top.
  await expect(page.getByRole('heading', { name: appName })).toBeFocused()
  await page.reload()
  await expect(result(page)).toBeVisible()
  // Any other address shows the comparison.
  await page.goto('./#nothing-here')
  await expect(result(page)).toBeVisible()
})

test('the licenses file is linked, reads right and lists what ships', async ({ page, baseURL }) => {
  await page.goto('./#sources')
  await page.getByRole('link', { name: noticesCopy.link }).click()
  await expect(page).toHaveURL(`${baseURL}${noticesCopy.file}`)
  const file = page.locator('body')
  // The intro has a curly apostrophe, which comes out wrong if the file isn't read as UTF-8.
  await expect(file).toContainText(noticesCopy.intro)
  for (const name of ['preact', 'papaparse', 'valibot', '@fontsource-variable/public-sans']) {
    const { version, license } = JSON.parse(
      readFileSync(`node_modules/${name}/package.json`, 'utf8'),
    )
    await expect(file).toContainText(`${name} ${version} (${license})`)
  }
  await expect(file).toContainText('SIL OPEN FONT LICENSE')
})

test('every link to a study is marked checked, and all the limits and choices are shown', async ({
  page,
}) => {
  await page.goto('./#sources')
  const { limits, rules, checklist } = sourcesCopy.points
  const points = [...limits, ...rules, ...checklist]
  await expect(page.locator('h4')).toHaveText(points.map(({ title }) => title))
  await expect(page.locator('.point > p')).toHaveText(points.map(({ text }) => text))
  await expect(page.locator('.sources li')).toHaveText(sourcesCopy.choicesList)

  const evidence = readFileSync('docs/evidence.md', 'utf8').split('\n')
  const all = await page
    .locator('.citations a')
    .evaluateAll((all) => all.map((a) => [a.textContent ?? '', a.getAttribute('href') ?? '']))
  const free = Object.values(freeCopies).map(([address]) => address)
  const links = all.filter(([, address]) => !free.includes(address))
  expect(new Set(links.map(([name]) => name)).size).toBe(Object.keys(sources).length)
  for (const [name, address] of links) {
    const row = evidence.find((line) => line.startsWith(`| ${name}, `))
    expect(row, name).toContain('| checked')
    expect(row, name).toContain(`](${address})`)
  }
  // Each free copy is beside its study, and says so out of context too. src/copy/sources.test.ts
  // holds the list itself to the same file.
  for (const [id, [address, what]] of Object.entries(freeCopies)) {
    const [name, paid] = sources[id as SourceId]
    const beside = page.locator('.citations span', { has: page.locator(`a[href="${paid}"]`) })
    const copy = beside.getByRole('link', { name: `${what} of ${name}`, exact: true }).first()
    await expect(copy).toHaveAttribute('href', address)
  }
})

test('the feedback link carries nothing about the team', async ({ page, baseURL }) => {
  await page.goto('./')
  await moveSlider(page, 'Tickets closed', 50)
  await page.getByRole('button', { name: 'Mei Tan', exact: true }).click()
  for (const screen of [footerCopy.sources, footerCopy.back]) {
    await expect(link(page, footerCopy.feedback)).toHaveAttribute('href', footerCopy.feedbackUrl)
    await link(page, screen).click()
  }
  expect(footerCopy.feedbackUrl).not.toMatch(/[?#]/)

  // Answered here, so nothing reaches the outside site.
  await page.context().route('https://github.com/**', (route) => route.fulfill({ body: 'Issues' }))
  const asked = page.waitForRequest('https://github.com/**')
  await link(page, footerCopy.feedback).click()
  const request = await asked
  expect(request.url()).toBe(footerCopy.feedbackUrl)
  expect(request.method()).toBe('GET')
  expect(request.postData()).toBeNull()
  const { referer = '' } = await request.allHeaders()
  expect(['', `${new URL(baseURL as string).origin}/`]).toContain(referer)
  const names = sampleScenario.performers.flatMap(({ name }) => name.split(' '))
  expect(JSON.stringify(await request.allHeaders())).not.toMatch(new RegExp(names.join('|')))
})

test('the sources page has nothing wrong and nothing off the side', async ({ page }) => {
  await page.goto('./#sources')
  await fontsReady(page)
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 812 })
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(wide).toBe(0)
    expect(await accessibilityProblems(page)).toEqual([])
  }
})
