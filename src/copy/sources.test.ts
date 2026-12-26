import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { freeCopies, sources, sourcesCopy } from './sources.ts'

const evidence = readFileSync('docs/evidence.md', 'utf8')
const { points, matrix, choicesList } = sourcesCopy

/** What docs/evidence.md says about the source with this name and address. */
const status = (name: string, address: string) =>
  evidence
    .split('\n')
    .find((line) => line.startsWith(`| ${name}, `) && line.includes(`](${address})`))
    ?.split(' | ')[1]

/** The part of docs/evidence.md under a heading. */
const part = (heading: string) => evidence.split(`## ${heading}\n`)[1].split('\n## ')[0]

test('every source is marked checked, and says so when only its summary was read', () => {
  for (const [name, address, read] of Object.values(sources)) {
    assert.equal(status(name, address), read ? 'checked, abstract' : 'checked, paper', name)
  }
  // Proof that a dropped source would be caught.
  const dropped = 'https://doi.org/10.1080/01608061.2019.1632241'
  assert.equal(status('Griffin et al. 2019', dropped), 'dropped')
})

test('every free copy the evidence file lists is offered, and is called what it is there', () => {
  const listed = Object.entries(sources).flatMap(([id, [name]]) => {
    const row = evidence.split('\n').find((line) => line.startsWith(`| ${name}, `))
    const [, address, rest] = row?.match(/\[free copy\]\((\S+)\)([^|(]*)/) ?? []
    return address ? [[id, [address, `free copy${rest.trimEnd()}`]]] : []
  })
  assert.ok(listed.length > 0)
  assert.deepEqual(freeCopies, Object.fromEntries(listed))
})

test('every point has a source, and every source is used', () => {
  const lists = [...points.limits, ...points.rules, matrix].map((point) =>
    point.sources.flatMap(([, ids]) => ids),
  )
  for (const ids of lists) assert.ok(ids.length > 0)
  assert.deepEqual(new Set(lists.flat().sort()), new Set(Object.keys(sources).sort()))
})

test('all the limits and all the tool’s own choices are there', () => {
  const limits = part('Limits the app must disclose').match(/^- /gm)
  assert.equal(points.limits.length, limits?.length)
  const choices = part("This tool's conventions, not science").split('.')[0].split(';')
  assert.equal(choicesList.length, choices.length)
})

test('nothing is claimed that the evidence file rules out', () => {
  assert.doesNotMatch(
    JSON.stringify(sourcesCopy),
    /proven|proves|guarantee|standard OBM|cheat|bigger bonus|how often|33 percent|33%/i,
  )
})
