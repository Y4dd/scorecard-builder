import { useRef, useState } from 'preact/hooks'
import { NumberField, SelectField, TextField } from '../components/Field.tsx'
import { Question } from '../components/Question.tsx'
import { Swatch } from '../components/Swatch.tsx'
import { Explained } from '../components/Term.tsx'
import { planRule } from '../copy/compare.ts'
import { fieldError } from '../copy/fields.ts'
import { measuresCopy } from '../copy/measures.ts'
import { plansCopy } from '../copy/plans.ts'
import { amountsIn, isUnclear, newPlan, withCompared, withoutPlan } from '../logic/plans.ts'
import type { Problem } from '../logic/validate.ts'
import type { Plan, Scenario } from '../types.ts'
import type { ScreenProps } from './props.ts'
import './plans.css'

/** Which of the two compared plans it is, if it is one. */
const placeOf = ({ comparePlanIds }: Scenario, { id }: Plan) =>
  ([0, 1] as const).find((place) => comparePlanIds[place] === id)

export function Plans({ heading, scenario, problems, onChange }: ScreenProps) {
  const { plans, comparePlanIds } = scenario
  /** The plan somebody wants to remove, by its id, because another tab can change it meanwhile. */
  const [leavingId, setLeavingId] = useState<string | null>(null)
  const leaving = plans.find(({ id }) => id === leavingId)
  /**
   * The menu somebody is choosing in, and the pair before the first choice there. Every choice counts
   * from that pair, because arrow keys choose each plan on the way, and passing over the other menu's
   * plan would leave the two swapped.
   */
  const visit = useRef<{ place: 0 | 1; pair: Scenario['comparePlanIds'] } | null>(null)
  const menus = [useRef<HTMLSelectElement>(null), useRef<HTMLSelectElement>(null)] as const
  const list = useRef<HTMLDivElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  const place = leaving ? placeOf(scenario, leaving) : undefined
  const hasAnother = plans.length > 2
  const names = plansCopy.names(plans)

  function answer(yes: boolean) {
    setLeavingId(null)
    if (!yes || !leaving) return // the focus is back where it was
    if (place === undefined) onChange(withoutPlan(scenario, leaving.id))
    // To what helps, or away from a button that is gone.
    const next = place !== undefined && hasAnother ? menus[place] : add
    next.current?.focus()
  }

  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {plansCopy.title}
      </h2>
      <p class="intro">{plansCopy.intro}</p>
      <div class="pair">
        {([0, 1] as const).map((place) => (
          <SelectField
            key={place}
            field={menus[place]}
            label={
              <>
                <Swatch plan={place} />
                {plansCopy.compared[place]}
              </>
            }
            value={comparePlanIds[place]}
            options={plans.map(({ id }, i) => ({ value: id, label: names[i] }))}
            error={fieldError(problems, 'comparedPlan', { place })}
            onCome={() => {
              visit.current = null
            }}
            onChange={(id) => {
              if (visit.current?.place !== place) visit.current = { place, pair: comparePlanIds }
              const { pair } = visit.current
              onChange(withCompared({ ...scenario, comparePlanIds: pair }, place, id))
            }}
          />
        ))}
      </div>
      <div ref={list} class="list">
        {plans.map((plan, i) => (
          <PlanRow
            key={plan.id}
            name={names[i]}
            plan={plan}
            scenario={scenario}
            problems={problems}
            onChange={(next) =>
              onChange({ ...scenario, plans: plans.map((one) => (one === plan ? next : one)) })
            }
            onRemove={() => setLeavingId(plan.id)}
          />
        ))}
      </div>
      <div class="adds">
        {(['threshold', 'scorecard', 'actual'] as const).map((type, i) => (
          <button
            key={type}
            ref={i === 0 ? add : undefined}
            type="button"
            onClick={() => {
              onChange({ ...scenario, plans: [...plans, newPlan(type, crypto.randomUUID())] })
              // The new row is there by now, because the store draws the page at once.
              list.current?.lastElementChild?.querySelector('input')?.focus()
            }}
          >
            {plansCopy.add[type]}
          </button>
        ))}
      </div>
      {leaving && (
        <Question
          words={
            place === undefined
              ? plansCopy.askRemove(
                  leaving,
                  leaving.type === 'actual' ? amountsIn(scenario, leaving) : 0,
                )
              : plansCopy.inUse(leaving, hasAnother)
          }
          onAnswer={answer}
        />
      )}
    </>
  )
}

interface RowProps {
  plan: Plan
  scenario: Scenario
  problems: readonly Problem[]
  onChange: (next: Plan) => void
}

function PlanRow({ name, onRemove, ...row }: RowProps & { name: string; onRemove: () => void }) {
  const { plan, scenario, problems, onChange } = row
  const rule = isUnclear(plan, problems) ? [] : planRule(plan, scenario)
  const place = placeOf(scenario, plan)
  return (
    <fieldset class="plan" aria-label={name}>
      <h3>{plansCopy.kinds[plan.type]}</h3>
      <div class="fields">
        <TextField
          label={plansCopy.name}
          value={plan.name}
          error={fieldError(problems, 'name', { plan })}
          onChange={(name) => onChange({ ...plan, name })}
        />
        <Rule {...row} />
      </div>
      <button type="button" onClick={onRemove}>
        {plansCopy.remove}
        <span class="unseen"> {name}</span>
      </button>
      {/* There even while it has nothing to say, so that typing moves nothing below it. */}
      <p class="rule">
        {rule.length > 0 && (
          <>
            <Swatch plan={place} />
            <Explained words={rule} />
          </>
        )}
      </p>
      {place === undefined && <p class="not-compared">{plansCopy.notCompared()}</p>}
    </fieldset>
  )
}

/** The fields of one plan's own rule. */
function Rule({ plan, scenario, problems, onChange }: RowProps) {
  const error = (field: Problem['field']) => fieldError(problems, field, { plan })
  const which = (field: Problem['field']) => `plan ${plan.id} ${field}`
  if (plan.type === 'threshold') {
    return (
      <>
        <SelectField
          label={plansCopy.measure}
          value={plan.measureId}
          options={scenario.measures.map(({ id, name }) => ({
            value: id,
            label: name.trim() || measuresCopy.unnamed,
          }))}
          error={error('measure')}
          onChange={(measureId) => onChange({ ...plan, measureId })}
        />
        <NumberField
          label={plansCopy.threshold(
            scenario.measures.find(({ id }) => id === plan.measureId)?.unit,
          )}
          value={plan.threshold}
          error={error('threshold')}
          which={which('threshold')}
          onChange={(threshold) => onChange({ ...plan, threshold })}
        />
        <NumberField
          label={plansCopy.payout}
          kind="money"
          value={plan.payoutCents}
          error={error('payout')}
          which={which('payout')}
          onChange={(payoutCents) => onChange({ ...plan, payoutCents })}
        />
      </>
    )
  }
  if (plan.type === 'scorecard') {
    return (
      <>
        <NumberField
          label={plansCopy.cap}
          value={plan.capPercent}
          error={error('cap')}
          which={which('cap')}
          onChange={(capPercent) => onChange({ ...plan, capPercent })}
        />
        <NumberField
          label={plansCopy.minimum}
          optional
          value={plan.minScore}
          error={error('minimum')}
          which={which('minimum')}
          onChange={(minScore) => onChange({ ...plan, minScore })}
        />
      </>
    )
  }
  return (
    <p class="amounts">
      {plansCopy.amounts(amountsIn(scenario, plan), scenario.performers.length)} {plansCopy.leftOut}{' '}
      <a href="#people">{plansCopy.toPeople}</a>
    </p>
  )
}
