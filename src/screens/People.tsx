import type { TargetedKeyboardEvent } from 'preact'
import { useId, useRef, useState } from 'preact/hooks'
import { NumberField, TextField } from '../components/Field.tsx'
import { ImportCsv } from '../components/ImportCsv.tsx'
import { Question } from '../components/Question.tsx'
import { fieldError } from '../copy/fields.ts'
import { peopleCopy } from '../copy/people.ts'
import { actualPayout } from '../logic/payout.ts'
import {
  actualPlans,
  countOf,
  newPerformer,
  remarksOn,
  resultOf,
  withOnly,
  withPayout,
  withResult,
} from '../logic/people.ts'
import type { Performer } from '../types.ts'
import type { ScreenProps, TeamProps } from './props.ts'
import './people.css'

/** Up to this many columns of figures fit on a laptop (people.css). */
const FITS = 7

/** A click on a button leaves the field in use only once it has worked. Leaving it can add or take away
    a line above the button, which would then move from under the pointer in the middle of the click. */
const stay = (event: MouseEvent) => event.preventDefault()

export function People({ heading, ...team }: ScreenProps) {
  const { scenario, onChange } = team
  const { measures, performers } = scenario
  const plans = actualPlans(scenario)
  const figures = 1 + measures.length + plans.length
  /** The ids of whoever somebody wants to remove. */
  const [asked, setAsked] = useState<string[]>([])
  const leaving = performers.filter(({ id }) => asked.includes(id))
  /** Cells pasted from a spreadsheet, while the window for them is open. */
  const [cells, setCells] = useState<string | null>(null)
  const table = useRef<HTMLTableElement>(null)
  const add = useRef<HTMLButtonElement>(null)

  /** Enter goes down a column, as in a spreadsheet, and with Shift up. */
  function goDown(event: TargetedKeyboardEvent<HTMLTableElement>) {
    const { key, shiftKey, isComposing, target } = event
    if (key !== 'Enter' || isComposing || !(target instanceof HTMLInputElement)) return
    // Or the same key would press the button that gets the focus.
    event.preventDefault()
    const cell = target.closest<HTMLTableCellElement>('th, td')
    const row = cell?.closest('tbody')
    const next = shiftKey ? row?.previousElementSibling : row?.nextElementSibling
    const input = next?.querySelector('tr')?.cells[cell?.cellIndex ?? 0]?.querySelector('input')
    if (input) {
      input.focus()
      input.select() // so typing replaces what is there, as after Tab
    } else if (!shiftKey) add.current?.focus()
  }

  function answer(yes: boolean) {
    setAsked([])
    if (!yes) return // the focus is back where it was
    const staying = performers.filter((one) => !leaving.includes(one))
    onChange(withOnly(scenario, staying))
    // The button that asked is gone. The one of the next row is in its place, unless that was the last.
    const next = table.current?.tBodies[performers.indexOf(leaving[0])]
    ;(next?.querySelector('button') ?? add.current)?.focus()
  }

  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {peopleCopy.title}
      </h2>
      {peopleCopy.intro.map((text) => (
        <p key={text} class="intro">
          {text}
        </p>
      ))}
      <div class="over-grid">
        <ImportCsv {...team} cells={cells} onCells={setCells} />
        <div class="period">
          <TextField
            label={peopleCopy.period}
            value={scenario.period}
            onChange={(period) => onChange({ ...scenario, period })}
          />
        </div>
      </div>
      <div class={figures > FITS ? 'scrolls' : 'scrolls fits'}>
        <table
          ref={table}
          class="people-grid"
          aria-label={peopleCopy.table}
          style={{ '--figures': figures }}
          onKeyDown={goDown}
          // A field would take several cells as one text. One copied cell ends in a line break too.
          onPaste={(event) => {
            const text = event.clipboardData?.getData('text/plain') ?? ''
            if (!/[\t\n]/.test(text.trim())) return
            event.preventDefault()
            setCells(text)
          }}
          // Playwright's WebKit leaves a field that gets the focus under the headings or the names.
          onKeyUp={({ key, target }) => {
            if (key !== 'Enter' && key !== 'Tab') return
            ;(target as Element).scrollIntoView({ block: 'nearest', inline: 'nearest' })
          }}
        >
          <thead>
            <tr>
              <th scope="col">{peopleCopy.name}</th>
              <th scope="col">{peopleCopy.role}</th>
              <th scope="col">{peopleCopy.bonus}</th>
              {measures.map((measure) => (
                <th scope="col" key={measure.id}>
                  {peopleCopy.measure(measure)}
                  <span class="hint">{measure.unit}</span>
                </th>
              ))}
              {plans.map((plan) => (
                <th scope="col" key={plan.id}>
                  {peopleCopy.plan(plan)}
                  <span class="hint">{peopleCopy.paid}</span>
                </th>
              ))}
              <th scope="col">
                <span class="unseen">{peopleCopy.remove}</span>
              </th>
            </tr>
          </thead>
          {performers.map((performer, i) => (
            <PersonRow
              key={performer.id}
              {...team}
              performer={performer}
              place={i + 1}
              onRemove={() => setAsked([performer.id])}
            />
          ))}
        </table>
      </div>
      <div class="under-grid">
        <button
          ref={add}
          type="button"
          onMouseDown={stay}
          // Enter held down a column stops here, or it would go on adding people.
          onKeyDown={(event) => event.key === 'Enter' && event.repeat && event.preventDefault()}
          onClick={() => {
            const added = newPerformer(crypto.randomUUID())
            onChange({ ...scenario, performers: [...performers, added] })
            // The new row is there by now, because the store draws the page at once.
            table.current?.lastElementChild?.querySelector('input')?.focus()
          }}
        >
          {peopleCopy.add}
        </button>
        {performers.length > 0 && (
          <button
            type="button"
            onMouseDown={stay}
            onClick={() => setAsked(performers.map(({ id }) => id))}
          >
            {peopleCopy.removeAll}
          </button>
        )}
      </div>
      {leaving.length > 0 && (
        <Question
          words={peopleCopy.askRemove(leaving, countOf(scenario, leaving))}
          onAnswer={answer}
        />
      )}
    </>
  )
}

/** One person's fields, and under them what their figures lead to. */
function PersonRow({
  scenario,
  problems,
  onChange,
  performer,
  place,
  onRemove,
}: TeamProps & { performer: Performer; place: number; onRemove: () => void }) {
  const plans = actualPlans(scenario)
  const id = useId()
  // The sentences wait until the field is left, or a line would come and go between two digits.
  const typing = useRef(false)
  const [, redraw] = useState({})
  const now = peopleCopy.remarks(remarksOn(scenario, performer))
  const shown = useRef(now)
  if (!typing.current) shown.current = now
  const remarks = shown.current
  /** The sentence about a measure or a plan, for its field. */
  const about = (column: string) => {
    const i = remarks.findIndex((remark) => remark.about.includes(column))
    return i < 0 ? undefined : `${id}-${i}`
  }

  const change = (changes: Partial<Performer>) =>
    onChange({
      ...scenario,
      performers: scenario.performers.map((one) =>
        one === performer ? { ...one, ...changes } : one,
      ),
    })
  const label = (column: string) => peopleCopy.field(performer, place, column)
  const { bonusOpportunityCents: bonus } = performer
  return (
    <tbody>
      <tr
        // On the way down, so before the field has drawn the page with the change in it.
        onInputCapture={() => {
          typing.current = true
        }}
        onFocusOut={() => {
          typing.current = false
          redraw({})
        }}
      >
        <th scope="row">
          <TextField
            cell
            label={peopleCopy.nameField(place)}
            value={performer.name}
            error={fieldError(problems, 'name', { performer })}
            onChange={(name) => change({ name })}
          />
        </th>
        <td>
          <TextField
            cell
            label={label(peopleCopy.role)}
            value={performer.role}
            onChange={(role) => change({ role })}
          />
        </td>
        <td>
          <NumberField
            cell
            kind="money"
            label={label(peopleCopy.bonus)}
            value={bonus}
            error={
              Number.isNaN(bonus)
                ? peopleCopy.noAmount
                : fieldError(problems, 'bonus', { performer })
            }
            onChange={(cents) => change({ bonusOpportunityCents: cents })}
          />
        </td>
        {scenario.measures.map((measure) => (
          <td key={measure.id}>
            <NumberField
              cell
              optional
              label={label(peopleCopy.measure(measure))}
              value={resultOf(scenario, performer.id, measure.id)}
              error={fieldError(problems, 'result', { performer, measure })}
              describedBy={about(measure.id)}
              onChange={(value) => onChange(withResult(scenario, performer.id, measure.id, value))}
            />
          </td>
        ))}
        {plans.map((plan) => {
          const cents = actualPayout(plan, performer)
          return (
            <td key={plan.id}>
              <NumberField
                cell
                optional
                kind="money"
                label={label(peopleCopy.plan(plan))}
                value={cents}
                error={
                  Number.isNaN(cents)
                    ? peopleCopy.noAmount
                    : fieldError(problems, 'actualPayout', { plan, performer })
                }
                describedBy={about(plan.id)}
                onChange={(next) => onChange(withPayout(scenario, plan.id, performer.id, next))}
              />
            </td>
          )
        })}
        <td>
          <button type="button" onMouseDown={stay} onClick={onRemove}>
            {peopleCopy.remove}
            <span class="unseen">{peopleCopy.removeWhom(performer, place)}</span>
          </button>
        </td>
      </tr>
      {remarks.length > 0 && (
        <tr class="mark">
          <td colSpan={4 + scenario.measures.length + plans.length}>
            <p>
              {remarks.map(({ text }, i) => (
                <span key={text} id={`${id}-${i}`}>
                  {text}{' '}
                </span>
              ))}
            </p>
          </td>
        </tr>
      )}
    </tbody>
  )
}
