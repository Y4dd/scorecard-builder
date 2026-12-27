import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { compare } from '../logic/compare.ts'
import { moveWeight } from '../logic/weights.ts'
import type { Plan, Scenario } from '../types.ts'
import { largestLossReason } from './compare.ts'
import { shortLossReason } from './summary.ts'
import { lossReason, paySum, scoreSum } from './working.ts'

// That the sums on the page can be redone by hand is checked in e2e/working.spec.ts. This checks the
// reasons, and the cases the sample lacks.
const START = [400, 300, 300]
const [planA, planB] = sampleScenario.plans as [Plan & { type: 'threshold' }, Plan]

function working(id: string, changes: Partial<Scenario> = {}, weights = START) {
  const { people, plans } = compare({ ...sampleScenario, ...changes }, weights)
  const person = people.find(({ performer }) => performer.id === id)
  assert.ok(person)
  return {
    reason: lossReason(person, plans, weights)?.text,
    pay: ([0, 1] as const).map((i) => paySum(person, plans, i)),
    scores: person.scores.map(scoreSum),
  }
}

test('the five who lose under the sample’s plans', () => {
  const alone = (value: number) =>
    `Plan A pays $500.00 on Tickets closed alone, because ${value} meets the threshold of 110.`
  const reasons = {
    noor: `${alone(112)} Plan B pays $467.50 on a total score of 93.5. Short of the goal: Tickets closed (112, goal 120).`,
    mei: `${alone(115)} Plan B pays $387.50 on a total score of 77.5. Short of the goal, largest effect on the total first: Customer rating (4.4, goal 4.6), Solved first time (75, goal 80), Tickets closed (115, goal 120).`,
    dana: `${alone(118)} Plan B pays $285.00 on a total score of 57. Short of the goal, largest effect on the total first: Solved first time (66, goal 80), Customer rating (4.2, goal 4.6), Tickets closed (118, goal 120).`,
    tom: `${alone(130)} Plan B pays $280.00 on a total score of 56. Short of the goal, largest effect on the total first: Solved first time (62, goal 80), Customer rating (4.1, goal 4.6).`,
    jordan: `${alone(122)} Plan B pays $0.00 on a total score of 42, because the minimum is 50. Short of the goal, largest effect on the total first: Solved first time (58, goal 80, below the baseline of 60), Customer rating (3.9, goal 4.6, below the baseline of 4).`,
  }
  for (const [id, reason] of Object.entries(reasons)) assert.equal(working(id).reason, reason)
  for (const id of ['priya', 'luis', 'eva', 'sam', 'alex']) {
    assert.equal(working(id).reason, undefined)
  }
})

test('a near-miss is told once, under the person’s figures, and a measure of no weight not at all', () => {
  assert.equal(
    working('jordan', {}, [450, 550, 0]).reason,
    'Plan A pays $500.00 on Tickets closed alone, because 122 meets the threshold of 110. Plan B pays $0.00, for the near-miss above. Short of the goal: Solved first time (58, goal 80, below the baseline of 60).',
  )
})

test('when lower is better, the sum and the reason turn around', () => {
  const [tickets, ...others] = sampleScenario.measures
  const minutes = { ...tickets, name: 'Minutes per ticket', baseline: 110, goal: 60 }
  const { reason, pay, scores } = working('jordan', {
    measures: [minutes, ...others],
    plans: [{ ...planA, threshold: 125 }, planB],
  })
  assert.equal(scores[0], '(110 − 122) ÷ (110 − 60) × 100 = −24, above the baseline, so 0')
  assert.equal(pay[0], 'Minutes per ticket: 122 is 125 or less, so $500.00')
  assert.match(reason ?? '', /Minutes per ticket \(122, goal 60, above the baseline of 110\)/)
  assert.equal(
    working('jordan', {
      measures: [minutes, ...others],
      plans: [{ ...planA, threshold: 70 }, planB],
    }).pay[0],
    'Minutes per ticket: 122 is above 70, so $0.00',
  )
})

test('a total over the plan’s cap is paid at the cap', () => {
  const capped = { ...planB, capPercent: 90 } as Plan
  const { reason, pay } = working('noor', { plans: [planA, capped] })
  assert.equal(pay[1], '93.5 is above the cap of 90, so $500.00 × 90% = $450.00')
  assert.match(reason ?? '', /on a total score of 93\.5, because it counts no more than 90\.$/)
})

test('other pairs of plans: turned around, and against what was really paid', () => {
  const turned = { comparePlanIds: ['plan-b', 'plan-a'] as [string, string] }
  assert.equal(
    working('priya', turned).reason,
    'Plan B pays $440.00 on a total score of 88. Plan A pays $0.00 on Tickets closed alone, because 100 doesn’t meet the threshold of 110.',
  )
  const paid: Plan = {
    id: 'plan-c',
    name: 'Plan C',
    type: 'actual',
    payoutsCents: { priya: 45000 },
  }
  const { reason, pay } = working('priya', {
    plans: [paid, planB],
    comparePlanIds: ['plan-c', 'plan-b'],
  })
  assert.equal(pay[0], '$450.00, as entered')
  assert.match(
    reason ?? '',
    /^Plan C paid \$450\.00, as entered\. Plan B pays \$440\.00 on a total score of 88\./,
  )
})

test('against what was paid, the heading is in the past too', () => {
  const paid: Plan = { id: 'c', name: 'Plan C', type: 'actual', payoutsCents: { priya: 40_000 } }
  const { people, plans } = compare(
    { ...sampleScenario, plans: [planB, paid], comparePlanIds: ['plan-b', 'c'] },
    START,
  )
  assert.deepEqual(lossReason(people[0], plans, START), {
    heading: 'Why Plan C paid less',
    text: 'Plan B pays $440.00 on a total score of 88. Plan C paid $400.00, as entered.',
  })
})

test('figures below zero and large ones can be read in a sum', () => {
  const scored = (value: number, baseline: number, goal: number) => {
    const [tickets, ...others] = sampleScenario.measures
    const results = sampleScenario.results.map((one) =>
      one.measureId === 'tickets' ? { ...one, value } : one,
    )
    return working('tom', { measures: [{ ...tickets, baseline, goal }, ...others], results })
      .scores[0]
  }
  assert.equal(scored(20, -10, 50), '(20 − (−10)) ÷ (50 − (−10)) × 100 = 50')
  assert.equal(scored(-0, 0, 8), '(0 − 0) ÷ (8 − 0) × 100 = 0')
  assert.equal(scored(-4, 0, -8), '(0 − (−4)) ÷ (0 − (−8)) × 100 = 50')
  assert.equal(
    scored(1_250_000.5, 1_000_000, 1_500_000),
    '(1,250,000.5 − 1,000,000) ÷ (1,500,000 − 1,000,000) × 100 = 50.0001',
  )
})

test('no reason judges anyone, or names them', () => {
  const JUDGING =
    /\b(poor|bad|weak|fail|laz|effort|attitude|worth|deserv|lack|careless|slow|disappoint|under-?perform|low performer|should|unfortunate|sad|sorry|worse|worst|better|best|good|great|excellent|strong|only|just|blame|fault|mistake|punish|penal|problem|struggl|try|tried|motivat|talent|skill|he|she|they|his|her|their|you)/i
  const [tickets, ...others] = sampleScenario.measures
  const paid: Plan = {
    id: 'paid',
    name: 'Paid',
    type: 'actual',
    payoutsCents: Object.fromEntries(sampleScenario.performers.map(({ id }) => [id, 30_000])),
  }
  const stricter = { ...planA, id: 'stricter', name: 'Plan C', threshold: 120 }
  const lower = { measures: [{ ...tickets, baseline: 125, goal: 60 }, ...others] }
  const changes: Partial<Scenario>[] = [
    {},
    { comparePlanIds: ['plan-b', 'plan-a'] },
    lower,
    { ...lower, comparePlanIds: ['plan-b', 'plan-a'] },
    { plans: [planA, { ...planB, capPercent: 60, minScore: null } as Plan] },
    { plans: [planA, paid], comparePlanIds: ['plan-a', 'paid'] },
    { plans: [paid, planB], comparePlanIds: ['paid', 'plan-b'] },
    { plans: [planA, stricter], comparePlanIds: ['plan-a', 'stricter'] },
  ]
  let reasons = 0
  for (const change of changes) {
    for (let measure = 0; measure < 3; measure++) {
      for (let units = 0; units <= 1000; units += 10) {
        const { weights } = moveWeight({ weights: START }, measure, units)
        const { people, plans, largestLosses } = compare({ ...sampleScenario, ...change }, weights)
        assert.doesNotMatch(String(largestLossReason(largestLosses, plans)), JUDGING)
        for (const person of people) {
          const reason = lossReason(person, plans, weights)
          assert.equal(reason !== null, person.difference < 0)
          if (!reason) continue
          reasons++
          const text = `${reason.heading} ${reason.text} ${shortLossReason(person, plans, weights)}`
          assert.doesNotMatch(text, JUDGING)
          assert.ok(!person.performer.name.split(' ').some((name) => text.includes(name)), text)
        }
      }
    }
  }
  assert.ok(reasons > 1000)
})
