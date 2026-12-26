import type { Problem } from '../logic/validate.ts'
import { weight } from './compare.ts'

// Every message about figures that can't be scored.

const fields: Record<NonNullable<Problem['field']>, string> = {
  baseline: 'baseline',
  goal: 'goal',
  cap: 'cap',
  minimum: 'minimum score',
  threshold: 'threshold',
  result: 'result',
  bonus: 'bonus opportunity',
  payout: 'payout',
  actualPayout: 'actual payout',
}

export function problemText({ code, field, measure, plan, performer, totalTenths = 0 }: Problem) {
  const where = [plan, performer, measure].flatMap((item) => item?.name ?? []).join(', ')
  const what = field ? fields[field] : ''
  const messages: Record<Problem['code'], string> = {
    weightTotal: `The weights total ${weight(totalTenths)}. They must total 100%.`,
    weight: `${where}: the weight must be from 0% to 100%, with at most 1 decimal.`,
    goalIsBaseline: `${where}: the goal can’t be the same as the baseline.`,
    measureCap: `${where}: the cap must be 100 or more.`,
    planCap: `${where}: the cap can’t be below 0%.`,
    minimumAboveCap: `${where}: the minimum score can’t be above the cap.`,
    decimals: `${where}: the ${what} can have at most 4 decimals.`,
    notANumber: `${where}: the ${what} must be a number.`,
    money: `${where}: the ${what} must be $0 or more, in whole cents.`,
    noMeasure: `${where}: choose a measure for the threshold.`,
  }
  return messages[code]
}
