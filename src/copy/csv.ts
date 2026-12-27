import type { CsvProblem } from '../store/csv.ts'
import { list } from './compare.ts'

// Every message about a CSV file, or pasted cells, that can't be read.

/** A length of time as a spreadsheet shows it: 5:48 or 0:05:48. */
const isTime = (cell = '') => /^\d+:\d\d/.test(cell)

/** Says where to look first, as "Row 3, Solved first time: ". */
export function csvProblemText({ code, row, column, cell = '', mark, firstRow }: CsvProblem) {
  const place = [row && `Row ${row}`, column].filter(Boolean).join(', ')
  const where = place && `${place}: `
  const typed = `“${cell}”`
  const money = column === 'bonus_opportunity' || column === 'actual_payout'
  const messages: Record<CsvProblem['code'], string> = {
    notText:
      'This isn’t a CSV file. In Excel, choose Save As and then “CSV UTF-8”, or copy the cells and paste them here.',
    noHeader:
      'this row must hold the column names: name, role, bonus_opportunity, and the name of each measure.',
    noPeople: 'There are no people in it, only column names.',
    quotes: 'a quote mark (") here has no partner, so the cells can’t be told apart.',
    unknownColumn:
      'no measure has this name. If this team needs the column, rename it. If not, delete it.',
    missingColumn: `this column is missing.${cell && ` ${typed} is read as the measure with that name.`}`,
    columnTwice: 'there is more than one column with this name.',
    outside: `${cell ? `${typed} is in a column without a name` : 'this row has more cells than row 1'}. If a number is split over two cells, write it without a comma, such as 1250.`,
    noName: 'the name is empty. If this row is a total, leave it out.',
    nameTwice: `${typed} is also in row ${firstRow}. Give each person a name of their own.`,
    blank: 'the amount is empty. Write 0 if there is none.',
    notANumber: money
      ? `${typed} isn’t an amount in dollars, such as 500.`
      : `${typed} isn’t a number. ${isTime(cell) ? `Write a time as one number, such as ${mark === ',' ? '5,8' : '5.8'} for 5:48.` : 'If there is no result, leave the cell empty.'}`,
    otherMark: `${typed} can’t be read. Decimals have a ${mark === ',' ? 'comma' : 'period'} in this file, as in ${mark === ',' ? '4,5' : '4.5'}.`,
    twoMeanings: `${typed} could mean ${cell.replace(/[.,]/, '')} or ${cell.replace(',', '.')}. Write it without the mark, or with another number of decimals.`,
    percentSign: `${typed} has a % sign, but this measure’s unit isn’t %. Take out the sign, or change the unit.`,
    fraction: `${typed} could mean ${cell}%, or be how a spreadsheet holds a percentage (0.5 for 50%). Write it with a % sign.`,
    negative: `${typed} is below $0.`,
    cents: `${typed} has more than 2 decimals. Write it with 2 at most, such as ${mark === ',' ? '1250,00' : '1250.00'}.`,
  }
  return where + messages[code]
}

/** As many row numbers as fit in two lines or so. */
const MOST_ROWS = 30

/**
 * Every problem, in the order of the rows. Where more than three rows have the same one in a column, they
 * are together in three lines: the first two in full, and one for the others. Columns that no measure is
 * named after are in one line.
 */
export function csvProblemLines(problems: readonly CsvProblem[]): string[] {
  const kind = ({ code, column, cell }: CsvProblem) => `${code} ${column} ${isTime(cell)}`
  const kinds = new Map<string, CsvProblem[]>()
  for (const problem of problems) {
    const same = kinds.get(kind(problem))
    if (same) same.push(problem)
    else kinds.set(kind(problem), [problem])
  }
  const unknown = problems.filter(({ code }) => code === 'unknownColumn')
  return problems.flatMap((problem) => {
    if (problem.code === 'unknownColumn' && unknown.length > 1) {
      if (problem !== unknown[0]) return []
      const names = list.format(unknown.map(({ column }) => `“${column}”`))
      return [
        `Row 1, ${names}: no measure has these names. Rename the columns this team needs, and delete the others.`,
      ]
    }
    const same = kinds.get(kind(problem)) ?? []
    if (same.length < 4) return [csvProblemText(problem)]
    if (problem !== same[0]) return []
    const { column } = problem
    const others = same.slice(2).map(({ row }) => `${row}`)
    const rows = others.length > MOST_ROWS ? '' : ` (${list.format(others)})`
    return [
      ...same.slice(0, 2).map(csvProblemText),
      `${column ? `${column}: the` : 'The'} same problem in ${others.length} more rows${rows}.`,
    ]
  })
}
