import type { Problem } from '../logic/validate.ts'
import { sentence, weight } from './compare.ts'

// Every message about a scenario that can't be saved, on the screens and for a file.

const fields: Record<Problem['field'], string> = {
  id: 'id',
  name: 'name',
  weight: 'weight',
  baseline: 'baseline',
  goal: 'goal',
  cap: 'cap',
  baselinePeriods: 'number of periods',
  bonus: 'bonus opportunity',
  result: 'result',
  measure: 'measure',
  threshold: 'threshold',
  payout: 'payout',
  minimum: 'minimum score',
  actualPayout: 'actual payout',
  comparedPlan: 'compared plan',
}

export function problemText({
  code,
  field,
  measure,
  plan,
  performer,
  totalTenths = 0,
}: Problem): string {
  // Something without a name yet can have other problems too.
  const where = [
    plan && (plan.name.trim() || 'A plan'),
    performer && (performer.name.trim() || 'A person'),
    measure && (measure.name.trim() || 'A measure'),
  ]
    .filter(Boolean)
    .join(', ')
  const what = fields[field]
  const [one, many] = measure
    ? ['measure', 'measures']
    : plan
      ? ['plan', 'plans']
      : ['person', 'people']
  const messages: Record<Problem['code'], string> = {
    noName: where ? `Every ${one} needs a name.` : 'The team needs a name.',
    // The name itself is blank only while names are hidden.
    nameTwice: `${performer?.name === '' ? 'Two or more people have the same name.' : sentence(`Two or more ${many} are named ${where}`)} Give each a name of its own.`,
    csvName: `A measure can’t be named ${where}, because a CSV file has a column of its own with that name.`,
    idTwice: `${where}: another ${one} has the same id.`,
    weightTotal: `The weights total ${weight(totalTenths)}. They must total 100%.`,
    weight: `${where}: the weight must be from 0% to 100%, with at most 1 decimal.`,
    goalIsBaseline: `${where}: the goal can’t be the same as the baseline.`,
    measureCap: `${where}: the cap must be 100 or more.`,
    periods: `${where}: the ${what} behind the baseline must be a whole number of 1 or more, or blank.`,
    planCap: `${where}: the cap can’t be below 0%.`,
    minimumBelowZero: `${where}: the minimum score can’t be below 0.`,
    minimumAboveCap: `${where}: the minimum score can’t be above the cap.`,
    decimals: `${where}: the ${what} can have at most 4 decimals.`,
    notANumber: `${where}: the ${what} must be a number.`,
    money: `${where}: the ${what} must be $0 or more, in whole cents.`,
    noMeasure: `${where}: choose a measure for the threshold.`,
    twoResults: `${where}: there is more than one result. Keep one.`,
    strayResult: 'There is a result for a person or a measure that isn’t in the team.',
    noPlan: 'Choose two plans to compare.',
    samePlan: 'Choose two different plans to compare.',
  }
  return messages[code]
}
