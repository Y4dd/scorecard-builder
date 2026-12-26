import Papa from 'papaparse'
import type { Measure, Performer, Result } from '../types.ts'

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
  /** The cell as it is in the file. */
  cell?: string
  /** For otherMark and cents: the decimal mark this file's numbers have. */
  mark?: Mark
}

/** The people in a file. A person without a result for a measure had a blank cell there. */
export interface CsvTeam {
  performers: Performer[]
  results: Result[]
  /** By performer id, null for a blank cell. Null as a whole when the file has no such column. */
  payoutsCents: Record<string, number | null> | null
}

type Mark = '.' | ','
type Place = Omit<CsvProblem, 'code'>

const required = ['name', 'role', 'bonus_opportunity']
const csvColumns = [...required, 'actual_payout']

/** Names are typed on one line in the app, so a line break in a cell counts as a space. */
const oneLine = (text: string) => text.trim().replace(/\s+/g, ' ')
const columnKey = (name: string) => oneLine(name).normalize().toLowerCase()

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

const numbers: Record<Mark, RegExp> = {
  '.': /^(?=.*\d)(-?)\$? *(\d+|[1-9]\d{0,2}(?:,\d{3})+)?(?:\.(\d+))?$/,
  ',': /^(?=.*\d)(-?)\$? *(\d+|[1-9]\d{0,2}(?:\.\d{3})+)?(?:,(\d+))?$/,
}

/** "$1,250.50" as "1250.50" when a period is the decimal mark, or undefined when it isn't a number then. */
function digits(cell: string, mark: Mark): string | undefined {
  // How Excel's accounting format writes a zero.
  if (/^\$ *-$/.test(cell)) return '0'
  const [found, sign, whole = '0', decimals] = numbers[mark].exec(cell) ?? []
  if (found === undefined) return undefined
  return sign + whole.replace(/\D/g, '') + (decimals ? `.${decimals}` : '')
}

const withoutPercent = (cell: string) => cell.replace(/\s*%$/, '')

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

  const known = [...csvColumns, ...measures.map(({ name }) => name)].map(columnKey)
  const places = new Map<string, number>()
  header.cells.forEach((cell, i) => {
    const key = columnKey(cell)
    const where = { row: 1, column: oneLine(cell) }
    if (key === '') return
    if (places.has(key)) add({ code: 'columnTwice', ...where })
    else if (!known.includes(key)) add({ code: 'unknownColumn', ...where })
    places.set(key, places.get(key) ?? i)
  })
  for (const column of [...required, ...measures.map(({ name }) => name)]) {
    if (!places.has(columnKey(column))) add({ code: 'missingColumn', row: 1, column })
  }
  /** A cell by its column's name, or undefined when the file has no such column. */
  const cellOf = (cells: string[], column: string) => {
    const place = places.get(columnKey(column))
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
      inPercent &&
      value !== 0 &&
      Math.abs(value) <= Math.max(1, Math.min(measure.baseline, measure.goal) / 10)
    ) {
      add({ ...where, code: 'fraction' })
    }
    return value
  }

  const team: CsvTeam = { performers: [], results: [], payoutsCents: null }
  if (places.has('actual_payout')) team.payoutsCents = {}

  for (const { row, cells } of people) {
    const at = (column: string, cell: string): Place => ({ row, column, cell })
    const id = newId()

    // shortcut: an empty or repeated name isn't refused, use the name rule of src/logic/validate.ts
    // once P2-T1 has landed it, before anything calls this
    const name = oneLine(cellOf(cells, 'name') ?? '')

    const bonus = cellOf(cells, 'bonus_opportunity')
    if (bonus === '') add({ code: 'blank', row, column: 'bonus_opportunity' })
    team.performers.push({
      id,
      name,
      role: oneLine(cellOf(cells, 'role') ?? ''),
      bonusOpportunityCents: bonus ? readMoney(bonus, at('bonus_opportunity', bonus)) : 0,
    })

    const paid = cellOf(cells, 'actual_payout')
    if (team.payoutsCents) {
      team.payoutsCents[id] = paid ? readMoney(paid, at('actual_payout', paid)) : null
    }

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
    cells.forEach((cell, i) => {
      if (i >= header.cells.length || (cell !== '' && header.cells[i] === ''))
        add({ code: 'outside', ...at(spreadsheetLetter(i), cell) })
    })
  }
  return problems.length > 0 ? { problems } : { team }
}
