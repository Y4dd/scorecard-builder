import { useMemo, useRef, useState } from 'preact/hooks'
import { money } from '../copy/compare.ts'
import { csvProblemLines } from '../copy/csv.ts'
import { fileButtonsCopy } from '../copy/fileButtons.ts'
import { importCsvCopy } from '../copy/importCsv.ts'
import { peopleCopy } from '../copy/people.ts'
import { problemText } from '../copy/validate.ts'
import { actualPayout } from '../logic/payout.ts'
import { actualPlans, countOf, remarksOn, resultOf } from '../logic/people.ts'
import { amountsIn } from '../logic/plans.ts'
import type { TeamProps } from '../screens/props.ts'
import { csvTemplate, decodeCsv, paidPlan, readCsv, withCsv } from '../store/csv.ts'
import { download } from '../store/download.ts'
import type { ActualPlan, Performer, Scenario } from '../types.ts'
import { Question } from './Question.tsx'
import './importCsv.css'

/** Around two thousand people. Far more would stop the page while they are read and drawn. */
const MOST = 100 * 1024

/** A file, with `why` in place of its text when it can't be read. */
interface Picked {
  name: string
  text?: string
  why?: string
}

async function readFile(file: File): Promise<Picked> {
  const { name } = file
  if (file.size > MOST) return { name, why: importCsvCopy.tooLarge }
  try {
    return { name, text: decodeCsv(new Uint8Array(await file.arrayBuffer())) }
  } catch {
    return { name, why: importCsvCopy.unread }
  }
}

/** The team as it would be with these people, or everything that is wrong with them, in words. */
function readPeople(text: string, { scenario, problems }: TeamProps) {
  // The columns are found by the measures' names.
  const unnamed = problems.find(({ field, measure }) => field === 'name' && measure)
  if (unnamed) return { wrong: [importCsvCopy.measureFirst(problemText(unnamed))] }
  if (text.length > MOST) return { wrong: [importCsvCopy.tooLarge] }
  const newId = () => crypto.randomUUID()
  const read = readCsv(text, scenario.measures, newId)
  if ('problems' in read) {
    return { wrong: csvProblemLines(read.problems), count: read.problems.length }
  }
  const next = withCsv(scenario, read.team, { id: newId(), name: importCsvCopy.newPlan })
  const plan = paidPlan(next)
  return { next, paidTo: read.team.payoutsCents && plan ? plan : undefined }
}

/**
 * Puts people from a CSV file, or from cells copied in a spreadsheet, in place of everyone. It shows what
 * it read first, as the team would be, and nothing changes until that is confirmed.
 */
export function ImportCsv({
  cells,
  onCells,
  ...team
}: TeamProps & {
  /** The pasted cells, or null while the window for them is closed. The grid opens it too. */
  cells: string | null
  onCells: (cells: string | null) => void
}) {
  const { scenario, problems, onChange } = team
  const input = useRef<HTMLInputElement>(null)
  const said = useRef<HTMLParagraphElement>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [done, setDone] = useState<{ people: Performer[]; paidTo?: ActualPlan } | null>(null)
  // Not once they are gone again, such as when another tab's team takes the place of this one.
  const stillHere = done?.people.some(({ id }) => scenario.performers.some((one) => one.id === id))
  const choose = () => input.current?.click()

  const file = picked?.name ?? null
  // An empty file is a mistake to name, but an empty field is where everybody starts.
  const text = picked ? picked.text : cells || undefined
  // From the text each time the team changes, because another tab can change the measures meanwhile.
  const read = useMemo(
    () => (text === undefined ? null : readPeople(text, team)),
    [text, scenario, problems], // what `team` holds
  )
  const wrong = picked?.why ? [picked.why] : read?.wrong
  const next = read?.next
  const comparesPaid = actualPlans(scenario).some(({ id }) => scenario.comparePlanIds.includes(id))
  const words = next
    ? importCsvCopy.ask({
        file,
        read: next.performers.length,
        incomplete: next.performers.filter((one) => remarksOn(next, one).missing.length > 0).length,
        leaving: scenario.performers.length,
        goes: countOf(scenario, scenario.performers),
        paidTo: read.paidTo,
        isNew: !paidPlan(scenario),
        emptied: actualPlans(scenario).filter(
          (plan) => plan.id !== read.paidTo?.id && amountsIn(scenario, plan) > 0,
        ),
        unpaid: comparesPaid && !read.paidTo,
      })
    : wrong && importCsvCopy.refuse(file, read?.count ?? 1)

  function answer(yes: boolean) {
    setPicked(null)
    onCells(null)
    if (!yes) return
    if (!next) return choose()
    setDone({ people: next.performers, paidTo: read.paidTo })
    onChange(next)
    // The field that the cells were pasted in is gone.
    said.current?.focus()
  }

  const outcome = words && (
    <section
      class="preview"
      aria-label={next ? importCsvCopy.preview : importCsvCopy.problems}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, and nothing in it can take the focus
      tabIndex={0}
    >
      {next && <Preview team={next} paidTo={read.paidTo} />}
      {wrong && (
        <ul>
          {wrong.map((one, i) => (
            <li key={i}>{one}</li>
          ))}
        </ul>
      )}
    </section>
  )

  return (
    <section class="import screen-only" aria-label={importCsvCopy.label}>
      <p>{importCsvCopy.hint}</p>
      <div>
        <button type="button" onClick={choose}>
          {importCsvCopy.file}
        </button>
        <button type="button" onClick={() => onCells('')}>
          {importCsvCopy.paste}
        </button>
        <button
          type="button"
          onClick={() =>
            download(
              fileButtonsCopy.fileName(
                importCsvCopy.templateName(scenario.name),
                new Date(),
                'csv',
              ),
              csvTemplate(scenario.measures),
              'text/csv',
            )
          }
        >
          {importCsvCopy.template}
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          hidden
          onChange={async ({ currentTarget }) => {
            const [chosen] = currentTarget.files ?? []
            if (chosen) setPicked(await readFile(chosen))
            currentTarget.value = '' // or the same file couldn't be picked again
          }}
        />
      </div>
      <p>{importCsvCopy.excel}</p>
      {done && stillHere && (
        <p ref={said} tabIndex={-1}>
          {importCsvCopy.done(done.people.length)}{' '}
          {done.paidTo && !scenario.comparePlanIds.includes(done.paidTo.id) && (
            <>
              {importCsvCopy.notCompared(done.paidTo)} <a href="#plans">{importCsvCopy.toPlans}</a>
            </>
          )}
        </p>
      )}
      {picked && words && (
        <Question words={words} onAnswer={answer}>
          {outcome}
        </Question>
      )}
      {cells !== null && (
        <Question
          words={{
            title: importCsvCopy.pasteTitle,
            // Once people are read, the question under the field says it, if it is so.
            text: importCsvCopy.pasteText(scenario.measures, comparesPaid && !next),
            yes: next && words?.yes,
            no: next && words ? words.no : importCsvCopy.close,
          }}
          onAnswer={answer}
        >
          <label>
            {importCsvCopy.cells}
            <textarea
              rows={4}
              autofocus
              wrap="off"
              spellcheck={false}
              autocomplete="off"
              value={cells}
              onInput={({ currentTarget }) => onCells(currentTarget.value)}
            />
          </label>
          {/* There before it says something, or a screen reader wouldn't hear it change. */}
          <p role="status">
            {words && (
              <>
                <strong>{words.title}</strong> {words.text}
              </>
            )}
          </p>
          {outcome}
        </Question>
      )}
    </section>
  )
}

/** Everyone who was read, with the sentences that the grid would have under their figures. */
function Preview({ team, paidTo }: { team: Scenario; paidTo?: ActualPlan }) {
  const { measures, performers } = team
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{importCsvCopy.name}</th>
          <th scope="col">{importCsvCopy.role}</th>
          <th scope="col">{importCsvCopy.bonus}</th>
          {measures.map((measure) => (
            <th scope="col" key={measure.id}>
              {measure.name}
              <span class="hint">{measure.unit}</span>
            </th>
          ))}
          {paidTo && <th scope="col">{importCsvCopy.paid}</th>}
        </tr>
      </thead>
      {performers.map((performer) => {
        const on = remarksOn(team, performer)
        const remarks = peopleCopy.remarks({
          ...on,
          unpaid: on.unpaid.filter((plan) => plan === paidTo),
        })
        const cents = paidTo ? actualPayout(paidTo, performer) : null
        return (
          <tbody key={performer.id}>
            <tr>
              <th scope="row">{performer.name}</th>
              <td>{performer.role}</td>
              <td>{money(performer.bonusOpportunityCents)}</td>
              {measures.map(({ id }) => (
                <td key={id}>{importCsvCopy.result(resultOf(team, performer.id, id))}</td>
              ))}
              {paidTo && <td>{cents === null ? '' : money(cents)}</td>}
            </tr>
            {remarks.length > 0 && (
              <tr class="mark">
                <td colSpan={measures.length + (paidTo ? 4 : 3)}>
                  <p>{remarks.map(({ text }) => text).join(' ')}</p>
                </td>
              </tr>
            )}
          </tbody>
        )
      })}
    </table>
  )
}
