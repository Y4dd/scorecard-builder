import { useRef, useState } from 'preact/hooks'
import { NumberField, TextField } from '../components/Field.tsx'
import { Question } from '../components/Question.tsx'
import { fieldError } from '../copy/fields.ts'
import { measuresCopy } from '../copy/measures.ts'
import { newMeasure, plansOn, resultsOf, withoutMeasure } from '../logic/measures.ts'
import type { Problem } from '../logic/validate.ts'
import type { Measure } from '../types.ts'
import type { ScreenProps } from './props.ts'
import './measures.css'

export function Measures({ heading, scenario, problems, onChange }: ScreenProps) {
  const { measures } = scenario
  /** The measure somebody wants to remove. */
  const [leaving, setLeaving] = useState<Measure | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  const users = leaving ? plansOn(scenario, leaving.id) : []

  function answer(yes: boolean) {
    setLeaving(null)
    if (!yes || !leaving) return // the button that asked gets the focus back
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
      {measuresCopy.intro.map((text) => (
        <p key={text} class="intro">
          {text}
        </p>
      ))}
      <div ref={list}>
        {measures.map((measure) => (
          <MeasureRow
            key={measure.id}
            measure={measure}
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
      <button
        ref={add}
        type="button"
        class="add"
        onClick={() => {
          onChange({ ...scenario, measures: [...measures, newMeasure(crypto.randomUUID())] })
          // The new row is there by now, because the store draws the page at once.
          list.current?.lastElementChild?.querySelector('input')?.focus()
        }}
      >
        {measuresCopy.add}
      </button>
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
  problems,
  onChange,
  onRemove,
}: {
  measure: Measure
  problems: readonly Problem[]
  onChange: (changes: Partial<Measure>) => void
  onRemove: () => void
}) {
  const error = (field: Problem['field']) => fieldError(problems, field, { measure })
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
        onChange={(baseline) => onChange({ baseline })}
      />
      <NumberField
        label={measuresCopy.goal}
        value={measure.goal}
        error={error('goal')}
        onChange={(goal) => onChange({ goal })}
      />
      <NumberField
        label={measuresCopy.weight}
        kind="weight"
        value={measure.weightTenths}
        error={error('weight')}
        onChange={(weightTenths) => onChange({ weightTenths })}
      />
      <NumberField
        label={measuresCopy.cap}
        value={measure.cap}
        error={error('cap')}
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
        onChange={(baselinePeriods) => onChange({ baselinePeriods })}
      />
      <button type="button" onClick={onRemove}>
        {measuresCopy.remove}
        <span class="unseen">{measuresCopy.removeWhich(measure)}</span>
      </button>
    </fieldset>
  )
}
