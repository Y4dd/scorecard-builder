import Papa from 'papaparse'
import { actualPlans, withOnly } from '../logic/people.ts'
import { digits, type Mark, withoutPercent } from '../logic/typed.ts'
import { csvColumns, nameKey } from '../logic/validate.ts'
import type { ActualPlan, Measure, Performer, Result, Scenario } from '../types.ts'

/** What is wrong with a file and where. The words for each are in src/copy/csv.ts. */
export interface CsvProblem {
  code:
    | 'notText'
    | 'noHeader'
    | 'noPeople'
    | 'quotes'
    | 'unknownColumn'
    | 'missingColumn'
    | 'columnTwice'
    | 'outside'
    | 'noName'
    | 'nameTwice'
    | 'blank'
    | 'notANumber'
    | 'otherMark'
    | 'twoMeanings'
    | 'percentSign'
    | 'fraction'
    | 'negative'
    | 'cents'
  /** As in the spreadsheet: the header is row 1. */
  row?: number
  /** The column's name, or its letter when it has none. */
  column?: string
  /** The cell as it is in the file. For missingColumn: a heading like it that is a measure's name. */
  cell?: string
  /** For nameTwice: the row that has the name already. */
  firstRow?: number
  /** For notANumber, otherMark and cents: the decimal mark this file's numbers have. */
  mark?: Mark
}

/** The people in a file. A person without a result for a measure had a blank cell there. */
interface CsvTeam {
  performers: Performer[]
  results: Result[]
  /** By performer id, null for a blank cell. Null as a whole when the file has no amounts at all. */
  payoutsCents: Record<string, number | null> | null
}

type Place = Omit<CsvProblem, 'code'>

/** The columns a file must have besides one for each measure. */
export const required = csvColumns.filter((name) => name !== 'actual_payout')

/** Names are typed on one line in the app, so a line break in a cell counts as a space. */
const oneLine = (text: string) => text.trim().replace(/\s+/g, ' ')

/** The app itself writes "Bonus opportunity" for bonus_opportunity, so a file can have it that way too. */
const fixedKey = (heading: string) => nameKey(heading).replace(/[ _-]+/g, '_')

/** Excel's plain "CSV" isn't UTF-8 but the code page of its Windows. */
// shortcut: assumes Windows-1252, as on the PC the fixtures were made on. A file from a Windows with
// another code page gets wrong letters, which the preview shows; offer a choice if that comes up
export function decodeCsv(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

const spreadsheetLetter = (index: number): string =>
  (index < 26 ? '' : spreadsheetLetter(Math.floor(index / 26) - 1)) +
  String.fromCharCode(65 + (index % 26))

/**
 * Reads a file, or cells pasted from a spreadsheet, for these measures. Either every row is right, or
 * the answer is the list of everything that isn't.
 */
export function readCsv(
  text: string,
  measures: readonly Measure[],
  newId: () => string,
): { team: CsvTeam } | { problems: CsvProblem[] } {
  // An Excel workbook, or Excel's "Unicode Text".
  if (text.includes('\0')) return { problems: [{ code: 'notText' }] }
  const problems: CsvProblem[] = []
  const add = (problem: CsvProblem) => {
    problems.push(problem)
  }

  const measureKeys = measures.map(({ name }) => nameKey(name))
  /** A heading as the column it stands for. A measure's own name comes first, or it couldn't be read. */
  const columnKey = (heading: string) => {
    const [key, fixed] = [nameKey(heading), fixedKey(heading)]
    return !measureKeys.includes(key) && csvColumns.includes(fixed) ? fixed : key
  }

  const input = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const parse = (delimiter: string, preview = 0) =>
    Papa.parse<string[]>(input, { delimiter, preview, newline: '\n' })
  const fixedIn = (delimiter: string) => {
    const header = (parse(delimiter, 1).data[0] ?? []).map(columnKey)
    return csvColumns.filter((name) => header.includes(name)).length
  }
  const delimiter = [',', ';', '\t'].reduce((a, b) => (fixedIn(b) > fixedIn(a) ? b : a))
  if (fixedIn(delimiter) === 0) return { problems: [{ code: 'noHeader', row: 1 }] }

  const { data, errors } = parse(delimiter)
  // After a stray quote mark, cells and rows can't be told apart.
  if (errors.length > 0) {
    const rows = new Set(errors.map(({ row = 0 }) => row + 1))
    return { problems: [...rows].map((row) => ({ code: 'quotes', row })) }
  }
  const [header, ...rows] = data.map((cells, i) => ({
    row: i + 1,
    cells: cells.map((cell) => cell.trim()),
  }))
  const people = rows.filter(({ cells }) => cells.some((cell) => cell !== ''))
  if (people.length === 0) add({ code: 'noPeople' })

  const known = [...csvColumns, ...measureKeys]
  const places = new Map<string, number>()
  const twice = new Set<string>()
  header.cells.forEach((cell, i) => {
    const key = columnKey(cell)
    const where = { row: 1, column: oneLine(cell) }
    if (key === '' || twice.has(key)) return
    if (places.has(key)) {
      twice.add(key)
      add({ code: 'columnTwice', ...where })
      return
    }
    places.set(key, i)
    if (!known.includes(key)) add({ code: 'unknownColumn', ...where })
  })
  for (const column of required) {
    if (places.has(column)) continue
    const cell = header.cells.find((heading) => fixedKey(heading) === column)
    add({ code: 'missingColumn', row: 1, column, cell })
  }
  for (const { name } of measures) {
    if (!places.has(nameKey(name))) add({ code: 'missingColumn', row: 1, column: name })
  }
  /** A cell by its column's name, or undefined when the file has no such column. */
  const cellOf = (cells: string[], column: string) => {
    const place = places.get(nameKey(column))
    return place === undefined ? undefined : (cells[place] ?? '')
  }

  // Which decimal mark the numbers have. Pasted cells don't tell, so another number has to: 4.5 or 4,5.
  const figureColumns = ['bonus_opportunity', 'actual_payout', ...measures.map(({ name }) => name)]
  const figures = people.flatMap(({ cells }) =>
    figureColumns.map((column) => withoutPercent(cellOf(cells, column) ?? '')),
  )
  const provenBy = (mark: Mark, other: Mark) =>
    figures.some((cell) => digits(cell, mark) !== undefined && digits(cell, other) === undefined)
  const [period, comma] = [provenBy('.', ','), provenBy(',', '.')]
  const mark: Mark = delimiter === ';' || (delimiter === '\t' && comma && !period) ? ',' : '.'
  // With commas between the cells it is a period, unless the other numbers say only the opposite.
  const proven = delimiter === ',' ? period || !comma : mark === '.' ? period : comma

  /** The number as plain digits, or undefined after noting why it can't be read. */
  function readDigits(cell: string, where: Place): string | undefined {
    const [here, elsewhere] = [digits(cell, mark), digits(cell, mark === '.' ? ',' : '.')]
    if (here === undefined) {
      add({ ...where, code: elsewhere === undefined ? 'notANumber' : 'otherMark', mark })
    } else if (
      elsewhere !== undefined &&
      elsewhere !== here &&
      !proven &&
      // With semicolons a comma is the decimal mark, so only 1.250 is in doubt there. If the other
      // numbers say the opposite, 1,250 is too.
      !(delimiter === ';' && (comma || !period) && cell.includes(','))
    ) {
      add({ ...where, code: 'twoMeanings' })
    } else return here
  }

  function readMoney(cell: string, where: Place): number {
    const read = readDigits(cell, where)
    if (read === undefined) return 0
    const [whole, decimals = ''] = read.split('.')
    const cents = Number(whole + decimals.padEnd(2, '0')) || 0 // never -0
    if (cents < 0) add({ ...where, code: 'negative' })
    else if (decimals.length > 2) add({ ...where, code: 'cents', mark })
    else if (!Number.isSafeInteger(cents)) add({ ...where, code: 'notANumber' })
    return cents
  }

  function readResult(cell: string, measure: Measure, where: Place): number {
    const bare = withoutPercent(cell)
    const read = readDigits(bare, where)
    if (read === undefined) return 0
    const value = Number(read) || 0
    const inPercent = /%|percent/i.test(measure.unit)
    // Beyond this, or at Infinity, digits have been lost.
    if (Math.abs(value) > Number.MAX_SAFE_INTEGER) add({ ...where, code: 'notANumber' })
    else if (bare !== cell) {
      if (!inPercent) add({ ...where, code: 'percentSign' })
    } else if (
      // Excel holds 62% as 0.62, and saves that when the cell isn't formatted as a percentage. So a
      // number that is small for this measure can be either, such as 1.05 for a quota of 80% to 120%.
      // While the baseline or the goal is still to be typed, 1 or less is small.
      inPercent &&
      value !== 0 &&
      Math.abs(value) <= Math.max(1, Math.min(measure.baseline, measure.goal) / 10 || 0)
    ) {
      add({ ...where, code: 'fraction' })
    }
    return value
  }

  const team: CsvTeam = { performers: [], results: [], payoutsCents: null }
  const payoutsCents: Record<string, number | null> = {}
  const rowOfName = new Map<string, number>()

  for (const { row, cells } of people) {
    const at = (column: string, cell: string): Place => ({ row, column, cell })
    const id = newId()

    const name = oneLine(cellOf(cells, 'name') ?? '')
    if (places.has('name')) {
      const firstRow = rowOfName.get(nameKey(name))
      if (name === '') add({ code: 'noName', row, column: 'name' })
      else if (firstRow) add({ code: 'nameTwice', ...at('name', name), firstRow })
      else rowOfName.set(nameKey(name), row)
    }

    const bonus = cellOf(cells, 'bonus_opportunity')
    if (bonus === '') add({ code: 'blank', row, column: 'bonus_opportunity' })
    team.performers.push({
      id,
      name,
      role: oneLine(cellOf(cells, 'role') ?? ''),
      bonusOpportunityCents: bonus ? readMoney(bonus, at('bonus_opportunity', bonus)) : 0,
    })

    const paid = cellOf(cells, 'actual_payout')
    payoutsCents[id] = paid ? readMoney(paid, at('actual_payout', paid)) : null

    for (const measure of measures) {
      const cell = cellOf(cells, measure.name)
      if (!cell) continue
      const value = readResult(cell, measure, at(measure.name, cell))
      team.results.push({ performerId: id, measureId: measure.id, value })
    }

    // A comma in a number without quotes splits it and moves the row's other cells along. Excel gives
    // every row as many cells as the header, so one more is a sign of that even when it is blank.
    // shortcut: a row that also lacks its last cell has the right number and isn't noticed. Only the
    // preview can show that one
    const outside = cells.findIndex(
      (cell, i) => i >= header.cells.length || (cell !== '' && header.cells[i] === ''),
    )
    if (outside >= 0) {
      add({ code: 'outside', ...at(spreadsheetLetter(outside), cells[outside]) })
    }
  }
  // The template has the column, and whoever leaves it empty has nothing to import there.
  if (Object.values(payoutsCents).some((cents) => cents !== null)) team.payoutsCents = payoutsCents
  return problems.length > 0 ? { problems } : { team }
}

/** The column names of a file for these measures, as a file that a spreadsheet opens. */
// The mark at the start is what tells Excel that it is UTF-8.
export const csvTemplate = (measures: readonly Measure[]) =>
  `\uFEFF${Papa.unparse([[...csvColumns, ...measures.map(({ name }) => oneLine(name))]])}\r\n`

/**
 * The plan that a file's actual payouts go into: the first of the compared ones, or else the first
 * there is.
 */
// shortcut: with several plans of actual payouts nobody can choose, offer a menu if anyone has several
export function paidPlan(scenario: Scenario): ActualPlan | undefined {
  const plans = actualPlans(scenario)
  const compared = scenario.comparePlanIds.map((id) => plans.find((plan) => plan.id === id))
  return compared.find(Boolean) ?? plans[0]
}

/**
 * The team with a file's people in place of everybody. What they were paid goes into `paidPlan`, or
 * into a new plan with this id and the first of these names that no other plan has.
 */
export function withCsv(
  scenario: Scenario,
  { performers, results, payoutsCents }: CsvTeam,
  added: { id: string; name: (n: number) => string },
): Scenario {
  const team = { ...withOnly(scenario, []), performers, results }
  if (!payoutsCents) return team
  const old = paidPlan(scenario)
  if (old) {
    const plans = team.plans.map((one) => (one.id === old.id ? { ...old, payoutsCents } : one))
    return { ...team, plans }
  }
  const taken = team.plans.map(({ name }) => nameKey(name))
  let n = 1
  while (taken.includes(nameKey(added.name(n)))) n++
  const plan: ActualPlan = { id: added.id, name: added.name(n), type: 'actual', payoutsCents }
  return { ...team, plans: [...team.plans, plan] }
}
