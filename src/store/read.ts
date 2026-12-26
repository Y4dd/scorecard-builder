import * as v from 'valibot'
import { type Problem, validate } from '../logic/validate.ts'
import type { Scenario } from '../types.ts'

type Data = Record<string, unknown>

/** What each new version of the saved format changed: the first step makes version 2 out of version 1. */
const migrations: ((data: Data) => Data)[] = []

/** The version this app writes. */
export const SCHEMA_VERSION = migrations.length + 1

const text = v.string()
const number = v.number()
const shape = v.object({
  schemaVersion: number,
  name: text,
  period: text,
  measures: v.array(
    v.object({
      id: text,
      name: text,
      unit: text,
      baseline: number,
      goal: number,
      weightTenths: number,
      cap: number,
      countsVolume: v.boolean(),
      baselineSource: text,
      baselinePeriods: v.nullable(number),
    }),
  ),
  performers: v.array(
    v.object({ id: text, name: text, role: text, bonusOpportunityCents: number }),
  ),
  results: v.array(v.object({ performerId: text, measureId: text, value: number })),
  plans: v.array(
    v.variant('type', [
      v.object({
        id: text,
        name: text,
        type: v.literal('threshold'),
        measureId: text,
        threshold: number,
        payoutCents: number,
      }),
      v.object({
        id: text,
        name: text,
        type: v.literal('scorecard'),
        minScore: v.nullable(number),
        capPercent: number,
      }),
      v.object({
        id: text,
        name: text,
        type: v.literal('actual'),
        // shortcut: Valibot leaves out the ids "constructor", "prototype" and "__proto__", which only a
        // file changed by hand can have, refuse those ids if anyone meets that
        payoutsCents: v.record(text, v.nullable(number)),
      }),
    ]),
  ),
  comparePlanIds: v.tuple([text, text]),
  updatedAt: text,
})

// Stops the type check when this shape and src/types.ts are no longer the same.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
true satisfies Same<v.InferOutput<typeof shape>, Scenario>

export type ReadResult =
  | { ok: true; scenario: Scenario }
  /** Not JSON at all, or JSON that isn't one of this app's scenarios. */
  | { ok: false; why: 'notJson' | 'notAScenario' }
  /** Saved by a later version of this app. */
  | { ok: false; why: 'newer' }
  /** A part is missing or of the wrong kind. `at` is where, such as "measures.0.goal". */
  | { ok: false; why: 'damaged'; at: string }
  /** Complete, but it breaks a rule. */
  | { ok: false; why: 'refused'; problems: Problem[] }

/** Reads a scenario from the browser's storage or from a file. The only way in for either. */
export function readScenario(json: string, steps = migrations): ReadResult {
  let data: Data | null
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, why: 'notJson' }
  }
  const version = data?.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, why: 'notAScenario' }
  }
  if (version > steps.length + 1) return { ok: false, why: 'newer' }
  try {
    for (let from = version; from <= steps.length; from++) {
      data = { ...steps[from - 1](data as Data), schemaVersion: from + 1 }
    }
  } catch {
    // A step meets the data before its shape is checked.
    return { ok: false, why: 'damaged', at: 'schemaVersion' }
  }
  const { success, output, issues } = v.safeParse(shape, data)
  if (!success) return { ok: false, why: 'damaged', at: v.getDotPath(issues[0]) ?? '' }
  const problems = validate(output)
  return problems.length > 0
    ? { ok: false, why: 'refused', problems }
    : { ok: true, scenario: output }
}
