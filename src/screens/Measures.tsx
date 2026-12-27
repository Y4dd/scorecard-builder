import { useRef, useState } from 'preact/hooks'
import { NumberField, TextField } from '../components/Field.tsx'
import { Points } from '../components/Points.tsx'
import { Question } from '../components/Question.tsx'
import { Explained } from '../components/Term.tsx'
import { weight } from '../copy/compare.ts'
import { fieldError } from '../copy/fields.ts'
import { measuresCopy } from '../copy/measures.ts'
import { sourcesCopy } from '../copy/sources.ts'
import {
  hasDirection,
  newMeasure,
  plansOn,
  resultsOf,
  spread,
  withoutMeasure,
} from '../logic/measures.ts'
import type { Problem } from '../logic/validate.ts'
import type { Measure, Scenario } from '../types.ts'
import type { ScreenProps } from './props.ts'
import './measures.css'

export function Measures({ heading, scenario, problems, onChange }: ScreenProps) {
  const { measures } = scenario
  /** The measure somebody wants to remove. */
  const [leaving, setLeaving] = useState<Measure | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  const total = measures.reduce((sum, { weightTenths }) => sum + weightTenths, 0)
  const addsUp = !problems.some(({ code }) => code === 'weight')
  const users = leaving ? plansOn(scenario, leaving.id) : []

  function answer(yes: boolean) {
    setLeaving(null)
    if (!yes || !leaving) return // the focus is back where it was
    if (users.length > 0) location.hash = 'plans'
    else {
      onChange(withoutMeasure(scenario, leaving.id))
      // Its button is gone, and a keyboard would start again from the top of the page.
      add.current?.focus()
    }
  }

  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {measuresCopy.title}
      </h2>
      <p class="intro">
        <Explained words={measuresCopy.intro} />
      </p>
      <div ref={list}>
        {measures.map((measure) => (
          <MeasureRow
            key={measure.id}
            measure={measure}
            scenario={scenario}
            problems={problems}
            onChange={(changes) =>
              onChange({
                ...scenario,
                measures: measures.map((one) => (one === measure ? { ...one, ...changes } : one)),
              })
            }
            onRemove={() => setLeaving(measure)}
          />
        ))}
      </div>
      <div class="under">
        <button
          ref={add}
          type="button"
          onClick={() => {
            onChange({ ...scenario, measures: [...measures, newMeasure(crypto.randomUUID())] })
            // The new row is there by now, because the store draws the page at once.
            list.current?.lastElementChild?.querySelector('input')?.focus()
          }}
        >
          {measuresCopy.add}
        </button>
        <p class="total">
          {addsUp ? (
            <>
              <span>{measuresCopy.total}</span>{' '}
              <span>
                <strong>{weight(total)}</strong>.
              </span>{' '}
              <strong>{measuresCopy.off(total)}</strong>
            </>
          ) : (
            <strong>{measuresCopy.noTotal}</strong>
          )}
        </p>
      </div>
      {measuresCopy.notes(measures).map((note) => (
        <p key={note} class="notice">
          {note}
        </p>
      ))}
      <p class="notice">
        {measuresCopy.choice} <a href="#sources">{sourcesCopy.title}</a>
      </p>
      <section>
        <h3>{sourcesCopy.checklist}</h3>
        <div>
          <p class="hint">{measuresCopy.checklistHint}</p>
          <Points of={sourcesCopy.points.checklist} />
        </div>
      </section>
      {leaving && (
        <Question
          words={
            users.length > 0
              ? measuresCopy.inUse(leaving, users)
              : measuresCopy.askRemove(leaving, resultsOf(scenario, leaving.id).length)
          }
          onAnswer={answer}
        />
      )}
    </>
  )
}

function MeasureRow({
  measure,
  scenario,
  problems,
  onChange,
  onRemove,
}: {
  measure: Measure
  scenario: Scenario
  problems: readonly Problem[]
  onChange: (changes: Partial<Measure>) => void
  onRemove: () => void
}) {
  const error = (field: Problem['field']) => fieldError(problems, field, { measure })
  const which = (field: Problem['field']) => `measure ${measure.id} ${field}`
  const reached = spread(scenario, measure)
  return (
    <fieldset class="measure" aria-label={measure.name.trim() || measuresCopy.unnamed}>
      <TextField
        label={measuresCopy.name}
        value={measure.name}
        error={error('name')}
        onChange={(name) => onChange({ name })}
      />
      <TextField
        label={measuresCopy.unit}
        value={measure.unit}
        onChange={(unit) => onChange({ unit })}
      />
      <NumberField
        label={measuresCopy.baseline}
        value={measure.baseline}
        error={error('baseline')}
        which={which('baseline')}
        onChange={(baseline) => onChange({ baseline })}
      />
      <NumberField
        label={measuresCopy.goal}
        value={measure.goal}
        error={error('goal')}
        which={which('goal')}
        onChange={(goal) => onChange({ goal })}
      />
      <NumberField
        label={measuresCopy.weight}
        kind="weight"
        value={measure.weightTenths}
        error={error('weight')}
        which={which('weight')}
        onChange={(weightTenths) => onChange({ weightTenths })}
      />
      <NumberField
        label={measuresCopy.cap}
        value={measure.cap}
        error={error('cap')}
        which={which('cap')}
        onChange={(cap) => onChange({ cap })}
      />
      <label class="check">
        <input
          type="checkbox"
          autocomplete="off"
          checked={measure.countsVolume}
          onChange={(event) => onChange({ countsVolume: event.currentTarget.checked })}
        />
        {measuresCopy.countsVolume}
      </label>
      <TextField
        label={measuresCopy.source}
        value={measure.baselineSource}
        onChange={(baselineSource) => onChange({ baselineSource })}
      />
      <NumberField
        label={measuresCopy.periods}
        optional
        value={measure.baselinePeriods}
        error={error('baselinePeriods')}
        which={which('baselinePeriods')}
        onChange={(baselinePeriods) => onChange({ baselinePeriods })}
      />
      <div class="facts">
        {hasDirection(measure) && <p>{measuresCopy.direction(measure)}</p>}
        <p>
          {reached ? (
            measuresCopy.spread(reached, measure, scenario.performers.length)
          ) : (
            <>
              {measuresCopy.noResults} <a href="#people">{measuresCopy.toPeople}</a>
            </>
          )}
        </p>
      </div>
      <button type="button" onClick={onRemove}>
        {measuresCopy.remove}
        <span class="unseen">{measuresCopy.removeWhich(measure)}</span>
      </button>
    </fieldset>
  )
}
