import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { badCsvs, goodCsv } from '../../e2e/fixtures.ts'
import { csvProblemLines, csvProblemText } from '../copy/csv.ts'
import { importCsvCopy } from '../copy/importCsv.ts'
import { sampleScenario } from '../data/sampleScenario.ts'
import { compare } from '../logic/compare.ts'
import { validate } from '../logic/validate.ts'
import type { ActualPlan, Measure, Plan, Scenario } from '../types.ts'
import { csvTemplate, decodeCsv, readCsv, withCsv } from './csv.ts'

const { measures } = sampleScenario
const [tickets, solved, rating] = measures

function read(text: string, forMeasures: readonly Measure[] = measures) {
  let ids = 0
  return readCsv(text, forMeasures, () => `person-${++ids}`)
}

function team(text: string, forMeasures?: readonly Measure[]) {
  const answer = read(text, forMeasures)
  assert.ok('team' in answer, `refused: ${JSON.stringify(answer)}`)
  return answer.team
}

/** Each problem as "row column code". */
function problems(text: string, forMeasures?: readonly Measure[]) {
  const answer = read(text, forMeasures)
  assert.ok('problems' in answer, 'nothing was refused')
  return answer.problems.map(({ row, column, code }) => [row, column, code].join(' '))
}

/** A line per person: name, role, bonus and actual payout in cents, then the results. */
function lines(text: string) {
  const { performers, results, payoutsCents } = team(text)
  return performers.map(({ id, name, role, bonusOpportunityCents }) => [
    name,
    role,
    bonusOpportunityCents,
    payoutsCents?.[id],
    ...measures.map(
      (m) => results.find((r) => r.performerId === id && r.measureId === m.id)?.value ?? null,
    ),
  ])
}

const header = 'name,role,bonus_opportunity,Tickets closed,Solved first time,Customer rating'
/** One person's file, with these cells for the bonus and the three results. */
const one = (cells: string[], delimiter = ',') =>
  [header.split(','), ['Ada Moss', 'Agent', ...cells]]
    .map((row) => row.map((cell) => (cell.includes(delimiter) ? `"${cell}"` : cell)))
    .map((row) => row.join(delimiter))
    .join('\n')
/** What that person's bonus in cents and results are read as. */
const figures = (cells: string[], delimiter?: string) => {
  const [[, , bonus, , ...results]] = lines(one(cells, delimiter))
  return [bonus, ...results]
}

test('the sample team comes out with the payouts of the table in docs/decisions/kickoff.md', () => {
  const { performers, results, payoutsCents } = team(goodCsv)
  const { people, costs } = compare({ ...sampleScenario, performers, results }, [400, 300, 300])
  const paid = people.map((p) => [p.performer.name, p.payouts[0] / 100, p.payouts[1] / 100])
  assert.deepEqual(paid.sort(), [
    ['Alex Kim', 0, 0],
    ['Dana Reyes', 500, 285],
    ['Eva Lind', 0, 385],
    ['Jordan Blake', 500, 0],
    ['Luis Ortega', 0, 407.5],
    ['Mei Tan', 500, 387.5],
    ['Noor Hassan', 500, 467.5],
    ['Priya Nair', 0, 440],
    ['Sam Okafor', 0, 0],
    ['Tom Walsh', 500, 280],
  ])
  assert.deepEqual(costs, [250_000, 265_250])
  // The file's actual_payout column holds what Plan A paid.
  for (const { performer, payouts } of people) {
    assert.equal(payoutsCents?.[performer.id], payouts[0], performer.name)
  }
})

for (const { rule, row, column, csv } of badCsvs) {
  test(`refused, with its row and column: ${rule}`, () => {
    const answer = read(csv)
    assert.ok('problems' in answer)
    assert.deepEqual(
      answer.problems.map((problem) => [problem.row, problem.column]),
      [[row, column]],
    )
    assert.ok(csvProblemText(answer.problems[0]).startsWith(`Row ${row}, ${column}: `))
  })
}

test('everything wrong is listed at once, in the order of the rows', () => {
  const csv = `name,role,bonus_opportunity,Tickets closed,tickets closed,Calls,Solved first time
Ada Moss,Agent,,abc,1,1,62
,Agent,500,100,1,1,n/a
ada moss ,Agent,-1,100,1,1,62,extra`
  assert.deepEqual(problems(csv), [
    '1 tickets closed columnTwice',
    '1 Calls unknownColumn',
    '1 Customer rating missingColumn',
    '2 bonus_opportunity blank',
    '2 Tickets closed notANumber',
    '3 name noName',
    '3 Solved first time notANumber',
    '4 name nameTwice',
    '4 bonus_opportunity negative',
    '4 H outside',
  ])
})

test('the app’s own spelling of a column is read, with spaces, hyphens or capitals', () => {
  const fixed = 'name,role,bonus_opportunity,actual_payout'
  assert.ok(goodCsv.startsWith(`${fixed},`))
  const same = lines(goodCsv)
  for (const heading of [
    'Name,Role,Bonus opportunity,Actual payout',
    'NAME, Role ,BONUS-OPPORTUNITY,actual  payout',
    'name,role,Bonus_Opportunity,Actual - Payout',
  ]) {
    assert.deepEqual(lines(goodCsv.replace(fixed, heading)), same, heading)
  }
  assert.deepEqual(problems(goodCsv.replace(fixed, `${fixed},Actual payout`)).slice(0, 1), [
    '1 Actual payout columnTwice',
  ])
  // Only for these columns: a measure is found by its own name.
  assert.deepEqual(problems(goodCsv.replace('Tickets closed', 'tickets_closed')), [
    '1 tickets_closed unknownColumn',
    '1 Tickets closed missingColumn',
  ])
})

test('a heading that is a measure’s name is that measure, also when it is like a column of the file', () => {
  const like = (name: string) => [{ ...tickets, name }, solved, rating]
  const cells = 'Ada Moss,Agent,500'
  const own = team(
    `name,role,bonus_opportunity,Bonus opportunity,Solved first time,Customer rating\n${cells},130,62,4.1`,
    like('Bonus opportunity'),
  )
  assert.equal(own.performers[0].bonusOpportunityCents, 50_000)
  assert.equal(own.results[0].value, 130)
  // The template has both columns.
  assert.ok(
    csvTemplate(like('Bonus opportunity')).includes('bonus_opportunity,actual_payout,Bonus'),
  )

  // Without the file's own column, nothing is guessed.
  const text = `name,role,Bonus opportunity,Solved first time,Customer rating\n${cells},62,4.1`
  const answer = read(text, like('Bonus opportunity'))
  assert.ok('problems' in answer)
  assert.deepEqual(csvProblemLines(answer.problems), [
    'Row 1, bonus_opportunity: this column is missing. “Bonus opportunity” is read as the measure with that name.',
  ])
  // One spelled like neither is the file's own, so it is the measure that is missing.
  assert.deepEqual(problems(text, like('bonus-opportunity')), ['1 bonus-opportunity missingColumn'])
})

test('a problem that many rows have in one column is told twice, then counted', () => {
  const people = (count: number, rating: (i: number) => string) =>
    [
      header,
      ...Array.from({ length: count }, (_, i) => `Person ${i + 1},Agent,500,130,62,${rating(i)}`),
    ].join('\n')
  const said = (text: string) => {
    const answer = read(text)
    assert.ok('problems' in answer)
    return csvProblemLines(answer.problems)
  }
  const full = (row: number, cell = 'n/a') =>
    `Row ${row}, Customer rating: “${cell}” isn’t a number. If there is no result, leave the cell empty.`

  // Three lines either way, so all of them are in full.
  assert.deepEqual(said(people(3, () => 'n/a')), [full(2), full(3), full(4)])
  assert.deepEqual(said(people(12, () => 'n/a')), [
    full(2),
    full(3),
    'Customer rating: the same problem in 10 more rows (4, 5, 6, 7, 8, 9, 10, 11, 12, and 13).',
  ])
  assert.match(said(people(32, () => 'n/a'))[2], /in 30 more rows \(4, 5, .* 32, and 33\)\.$/)
  assert.equal(
    said(people(33, () => 'n/a'))[2],
    'Customer rating: the same problem in 31 more rows.',
  )
  // Another problem in that column, or the same one in another, stays by itself and in its place.
  const mixed = people(6, (i) => (i === 2 ? '4.1%' : 'n/a')).replace('Agent,500', 'Agent,abc')
  assert.deepEqual(said(mixed), [
    'Row 2, bonus_opportunity: “abc” isn’t an amount in dollars, such as 500.',
    full(2),
    full(3),
    'Customer rating: the same problem in 3 more rows (5, 6, and 7).',
    'Row 4, Customer rating: “4.1%” has a % sign, but this measure’s unit isn’t %. Take out the sign, or change the unit.',
  ])
  // Two slips in every row: first all about the one, then all about the other.
  const both = said(people(12, () => 'n/a').replaceAll(',500,', ',abc,'))
  assert.deepEqual(
    both.map((line) => line.replace(/: .*/, '')),
    [
      'Row 2, bonus_opportunity',
      'Row 3, bonus_opportunity',
      'bonus_opportunity',
      'Row 2, Customer rating',
      'Row 3, Customer rating',
      'Customer rating',
    ],
  )
  // Without a column.
  assert.equal(
    csvProblemLines([2, 3, 4, 5].map((row) => ({ code: 'quotes', row })))[2],
    'The same problem in 2 more rows (4 and 5).',
  )
  // However often a heading comes back, it is one thing to put right.
  assert.deepEqual(problems(`${header},role,Role\nAda Moss,Agent,500,130,62,4.1,a,b`), [
    '1 role columnTwice',
  ])
})

test('a time is told how to be written, with this file’s decimal mark', () => {
  const said = (text: string) => {
    const answer = read(text)
    assert.ok('problems' in answer)
    return csvProblemLines(answer.problems)
  }
  const result = (cell: string) => `${header}\nAda Moss,Agent,500,130,62,${cell}`
  for (const cell of ['5:48', '0:05:48', '5:48:00 AM']) {
    assert.deepEqual(said(result(cell)), [
      `Row 2, Customer rating: “${cell}” isn’t a number. Write a time as one number, such as 5.8 for 5:48.`,
    ])
  }
  assert.match(said(result('5:48').replaceAll(',', ';'))[0], /such as 5,8 for 5:48\.$/)
  // In a column of money, it isn't a time that belongs there.
  assert.deepEqual(said(result('4.1').replace(',500,', ',5:48,')), [
    'Row 2, bonus_opportunity: “5:48” isn’t an amount in dollars, such as 500.',
  ])
  // Four other slips in the column don't take its place.
  const cells = ['n/a', 'n/a', 'n/a', 'n/a', '5:48']
  const mixed = cells.map((cell, i) => `Person ${i},Agent,500,130,62,${cell}`)
  assert.match(said([header, ...mixed].join('\n')).at(-1) as string, /^Row 6, .* 5\.8 for 5:48\.$/)
})

test('columns that no measure is named after are told once, with what to do', () => {
  const said = (more: string) => {
    const answer = read(`${header}${more}\nAda Moss,Agent,500,130,62,4.1`)
    assert.ok('problems' in answer)
    return csvProblemLines(answer.problems)
  }
  assert.deepEqual(said(',Calls'), [
    'Row 1, Calls: no measure has this name. If this team needs the column, rename it. If not, delete it.',
  ])
  assert.deepEqual(said(',Calls,Hold time,role,Notes'), [
    'Row 1, “Calls”, “Hold time”, and “Notes”: no measure has these names. Rename the columns this team needs, and delete the others.',
    'Row 1, role: there is more than one column with this name.',
  ])
  // One of them can be a column that the team needs, so the advice can't be only to delete it.
  const answer = read(
    'Employee,role,bonus_opportunity,Tickets closed,Solved first time,Customer rating\nAda Moss,Agent,500,130,62,4.1',
  )
  assert.ok('problems' in answer)
  assert.deepEqual(csvProblemLines(answer.problems), [
    'Row 1, Employee: no measure has this name. If this team needs the column, rename it. If not, delete it.',
    'Row 1, name: this column is missing.',
  ])
})

// Made by e2e/excel/make.ps1. The three have the same sheet in them.
const excelTeam = [
  ['Zoë Müller', 'Support agent', 125_000, 125_000, 1130, 62, 4.1],
  ['José Núñez', 'Support agent (part time)', 50_000, 0, 100, 82, 4.7],
  ['Siobhán O’Brien', 'Lead, evenings', 100_050, null, 95, 70, null],
  ['René "Ren" Dubé', 'Support agent', 50_000, 50_000, 122, 58, 3.9],
]
const fromExcel = (file: string) => readFileSync(`e2e/excel/${file}`)

test('the files are as Excel saved them, not rewritten by git', () => {
  for (const file of ['csv-utf8.csv', 'csv-plain.csv']) {
    assert.ok(fromExcel(file).includes('4.1,,\r\n'), file)
  }
  assert.ok(
    fromExcel('csv-utf8.csv')
      .subarray(0, 3)
      .equals(Buffer.from([0xef, 0xbb, 0xbf])),
  )
  // The apostrophe in O’Brien, which only Windows-1252 has here.
  assert.ok(fromExcel('csv-plain.csv').includes(0x92))
})

test('Excel’s "CSV UTF-8" and plain "CSV" are read', () => {
  assert.deepEqual(lines(decodeCsv(fromExcel('csv-utf8.csv'))), excelTeam)
  assert.deepEqual(lines(decodeCsv(fromExcel('csv-plain.csv'))), excelTeam)
})

test('cells with tabs between them are read, as in a paste', () => {
  // The same cells as text with tabs, which Excel saves in UTF-16. The clipboard itself wasn't used.
  const pasted = new TextDecoder('utf-16le').decode(fromExcel('unicode-text.txt'))
  assert.deepEqual(lines(pasted), excelTeam)
})

test('a file that isn’t text is refused in one line', () => {
  assert.deepEqual(problems(decodeCsv(fromExcel('unicode-text.txt'))), ['  notText'])
  assert.deepEqual(problems('Tom Walsh,Support agent,500'), ['1  noHeader'])
  assert.deepEqual(problems(''), ['1  noHeader'])
  assert.deepEqual(problems(`${header}\n,,,,,\n`), ['  noPeople'])
})

test('Google Sheets’ format is read', () => {
  // Written by hand: UTF-8 without a mark at the start, and quotes only where a cell needs them.
  const csv = [
    'name,role,bonus_opportunity,actual_payout,Tickets closed,Solved first time,Customer rating',
    'Zoë Müller,Support agent,"$1,250.00","$1,250.00","1,130",62%,4.1',
    'José Núñez,"Support agent\n(part time)",$500.00,$0.00,100,82%,4.7',
    'Siobhán O’Brien,"Lead, evenings","$1,000.50",,95,70%,',
    '"René ""Ren"" Dubé",Support agent,$500.00,$500.00,122,58%,3.9',
  ].join('\r\n')
  assert.deepEqual(lines(decodeCsv(new TextEncoder().encode(csv))), excelTeam)
})

test('rows are numbered as in the spreadsheet, past empty rows and line breaks in cells', () => {
  const csv = `${header}\r\n"Ada\nMoss",Agent,500,100,62,4\r\n,,,,,\r\nBen Hale,Agent,500,abc,62,4\r\n`
  assert.deepEqual(problems(csv), ['4 Tickets closed notANumber'])
  // The line ends of a Mac's old format, and a mix.
  assert.deepEqual(problems(csv.replaceAll('\r\n', '\r')), ['4 Tickets closed notANumber'])
  assert.deepEqual(problems(csv.replace('\r\n', '\n')), ['4 Tickets closed notANumber'])
})

test('the columns can come in any order, in any letter case, with a line break', () => {
  const csv =
    'customer RATING,"Solved\nfirst  time",Name,tickets closed,Bonus_Opportunity,ROLE\n4.1,62,Ada Moss,130,500,'
  assert.deepEqual(lines(csv), [['Ada Moss', '', 50_000, undefined, 130, 62, 4.1]])
})

test('a blank result leaves the result out, and isn’t 0', () => {
  assert.deepEqual(figures(['500', '', ' ', '0']), [50_000, null, null, 0])
  // The last cells of a row can be missing altogether.
  assert.deepEqual(lines(`${header}\nAda Moss,Agent,500`)[0].slice(4), [null, null, null])
})

test('without an actual_payout column there are no payouts, and a blank cell is a blank one', () => {
  assert.equal(team(one(['500', '1', '62', '4'])).payoutsCents, null)
  const csv = 'name,role,bonus_opportunity,actual_payout\nAda Moss,Agent,500,\nBen Hale,Agent,500,0'
  assert.deepEqual(team(csv, []).payoutsCents, { 'person-1': null, 'person-2': 0 })
  // As in the template, for a team that has no use for the column.
  assert.equal(team(csv.replace(/0$/, ''), []).payoutsCents, null)
})

test('amounts and numbers are read as a spreadsheet writes them', () => {
  assert.deepEqual(figures([' $1,250.00 ', '1,130', '62%', '4.1']), [125_000, 1130, 62, 4.1])
  assert.deepEqual(figures(['$1,234,567.8', '-1,130', '-0%', '.5']), [123_456_780, -1130, 0, 0.5])
  // An accounting format's zero.
  assert.deepEqual(figures([' $-   ', '0', '0', '0']), [0, 0, 0, 0])
  // 8.29 * 100 is 828.9999999999999.
  assert.deepEqual(figures(['8.29', '66.66666667', '62.12 %', '4']), [829, 66.66666667, 62.12, 4])
})

test('a minus sign as this app writes it is read', () => {
  for (const delimiter of [',', '\t']) {
    const cells = ['500', '−1,130.5', '−62%', '4.1']
    assert.deepEqual(figures(cells, delimiter), [50_000, -1130.5, -62, 4.1])
  }
  // The sign doesn't hide which mark is the decimal one.
  assert.deepEqual(figures(['500', '1.130', '62%', '−4,5'], '\t'), [50_000, 1130, 62, -4.5])
})

const refusedNumbers = [
  ['-', 'notANumber'],
  ['−', 'notANumber'],
  ['1.23457E+14', 'notANumber'],
  ['#DIV/0!', 'notANumber'],
  ['1,25,000', 'notANumber'],
  ['0,125', 'otherMark'],
  ['4,5', 'otherMark'],
  ['1 130', 'notANumber'],
  ['100\n130', 'notANumber'],
  ['4-May', 'notANumber'],
  ['130 tickets', 'notANumber'],
  ['NaN', 'notANumber'],
  ['Infinity', 'notANumber'],
  ['0x10', 'notANumber'],
  ['9'.repeat(400), 'notANumber'],
  ['12345678901234567890', 'notANumber'],
  ['62%', 'percentSign'],
]
for (const [cell, code] of refusedNumbers) {
  test(`the result ${JSON.stringify(cell.slice(0, 12))} is refused: ${code}`, () => {
    const csv = `${header}\nAda Moss,Agent,500,"${cell}",62,4.1`
    assert.deepEqual(problems(csv), [`2 Tickets closed ${code}`])
  })
}

const refusedAmounts = [
  ['', 'blank'],
  ['-', 'notANumber'],
  ['€500', 'notANumber'],
  ['10%', 'notANumber'],
  ['-$500.00', 'negative'],
  ['−$500.00', 'negative'],
  ['($500.00)', 'notANumber'],
  ['500.005', 'cents'],
  ['1.250', 'cents'],
  ['500,00', 'otherMark'],
  ['99999999999999.99', 'notANumber'],
]
for (const [cell, code] of refusedAmounts) {
  test(`the amount "${cell}" is refused: ${code}`, () => {
    assert.deepEqual(problems(one([cell, '130', '62', '4.1'])), [`2 bonus_opportunity ${code}`])
  })
}

test('in a file with semicolons a comma is the decimal mark', () => {
  assert.deepEqual(figures(['$1.250,50', '1.130', '62,5%', '4,1'], ';'), [125_050, 1130, 62.5, 4.1])
  assert.deepEqual(figures(['500', '130', '62', '4,125'], ';'), [50_000, 130, 62, 4.125])
  assert.deepEqual(problems(one(['500.00', '1,130.5', '62', '4.1'], ';')), [
    '2 bonus_opportunity otherMark',
    '2 Tickets closed otherMark',
    '2 Customer rating otherMark',
  ])
  // Nothing else in the file shows which mark its numbers have.
  assert.deepEqual(problems(one(['500', '1.130', '62', '4'], ';')), [
    '2 Tickets closed twoMeanings',
  ])
})

test('in pasted cells another number has to show which mark is the decimal one', () => {
  assert.deepEqual(figures(['$1,250', '1,130', '62%', '4.1'], '\t'), [125_000, 1130, 62, 4.1])
  assert.deepEqual(figures(['1.250,00', '1.130', '62%', '4'], '\t'), [125_000, 1130, 62, 4])
  assert.deepEqual(figures(['500', '1,130', '62.5', '4.125'], '\t'), [50_000, 1130, 62.5, 4.125])
  assert.deepEqual(problems(one(['500', '1,130', '62%', '4'], '\t')), [
    '2 Tickets closed twoMeanings',
  ])
  assert.deepEqual(problems(one(['500', '130', '62%', '4.125'], '\t')), [
    '2 Customer rating twoMeanings',
  ])
  assert.deepEqual(problems(one(['500.00', '130', '62%', '4,5'], '\t')), [
    '2 Customer rating otherMark',
  ])
})

test('a small number for a measure in % can be a fraction, so it needs its % sign', () => {
  const cases = [
    { baseline: 60, goal: 80, cells: ['0.62', '1', '-0.05'] },
    { baseline: 5, goal: 1, cells: ['0.05', '0.8'] }, // an error rate
    { baseline: 80, goal: 120, cells: ['0.95', '1.05', '1.2'] }, // a quota
  ]
  for (const { cells, ...range } of cases) {
    for (const unit of ['%', '% solved', 'Percent']) {
      const forMeasures = [tickets, { ...solved, ...range, unit }, rating]
      const solvedAs = (cell: string) =>
        team(one(['500', '130', cell, '4']), forMeasures).results[1].value
      for (const cell of cells) {
        const refused = problems(one(['500', '130', cell, '4']), forMeasures)
        assert.deepEqual(refused, ['2 Solved first time fraction'], cell)
        assert.equal(solvedAs(`${cell}%`), Number(cell))
      }
      assert.deepEqual(['0', '62', '112.5'].map(solvedAs), [0, 62, 112.5])
    }
  }
})

test('while the baseline isn’t typed yet, a number up to 1 can still be a fraction', () => {
  const forMeasures = [tickets, { ...solved, baseline: Number.NaN }, rating]
  assert.deepEqual(problems(one(['500', '130', '0.62', '4']), forMeasures), [
    '2 Solved first time fraction',
  ])
  assert.equal(team(one(['500', '130', '62', '4']), forMeasures).results[1].value, 62)
})

test('names that look the same are one name, and the later row is the one refused', () => {
  const rows = ['Zoë Lind', 'ZOE\u0308  LIND', 'Zoe Lind', 'zoë lind']
  const csv = [header, ...rows.map((name) => `${name},Agent,500,130,62,4.1`)].join('\n')
  const answer = read(csv)
  assert.ok('problems' in answer)
  assert.deepEqual(answer.problems.map(csvProblemText), [
    'Row 3, name: “ZOE\u0308 LIND” is also in row 2. Give each person a name of their own.',
    'Row 5, name: “zoë lind” is also in row 2. Give each person a name of their own.',
  ])
})

test('numbers that contradict the file’s decimal mark put the others in doubt', () => {
  assert.deepEqual(problems(one(['500', '1.250', '62', '4,5'])), [
    '2 Tickets closed twoMeanings',
    '2 Customer rating otherMark',
  ])
  assert.deepEqual(problems(one(['500.00', '1,130', '62', '4.1'], ';')), [
    '2 bonus_opportunity otherMark',
    '2 Tickets closed twoMeanings',
    '2 Customer rating otherMark',
  ])
  // With nothing to contradict it, the separator decides.
  assert.deepEqual(figures(['500', '1,130', '62', '4'], ';'), [50_000, 1.13, 62, 4])
  assert.deepEqual(figures(['500', '1.130', '62', '4']), [50_000, 1.13, 62, 4])
})

test('a number split by its comma is refused, naming the cell outside the table', () => {
  const csv = `${header}\nAda Moss,Agent,500,130,62,4.1\nBen Hale,Agent,1,250,130,62,4.1`
  assert.deepEqual(problems(csv), ['3 G outside'])
  // The last result is blank, so the extra cell is too.
  assert.deepEqual(problems(`${header}\nBen Hale,Agent,1,250,130,62,`), ['2 G outside'])
  assert.deepEqual(problems(`${header},\nAda Moss,Agent,500,130,62,4.1,good`), ['2 G outside'])
  // Once for each row.
  assert.deepEqual(problems(`${header}\nBen Hale,Agent,1,250,130,62,,,`), ['2 G outside'])
})

test('a quote mark without a partner is refused at its row', () => {
  assert.deepEqual(problems(`${header}\nAda Moss,"Agent,500,130,62,4.1`), ['2  quotes'])
  assert.deepEqual(problems(`${header}\nAda Moss,A,500,1,62,4\n"Ben" Hale,A,500,1,62,4`), [
    '3  quotes',
  ])
})

test('each problem has words, without a hole in them', () => {
  const place = { row: 3, column: 'Tickets closed', cell: '1,250', mark: ',' } as const
  const codes = [
    [
      'cents',
      'Row 3, Tickets closed: “1,250” has more than 2 decimals. Write it with 2 at most, such',
    ],
    [
      'twoMeanings',
      'Row 3, Tickets closed: “1,250” could mean 1250 or 1.250. Write it without the',
    ],
    [
      'otherMark',
      'Row 3, Tickets closed: “1,250” can’t be read. Decimals have a comma in this file',
    ],
  ] as const
  for (const [code, words] of codes) {
    assert.ok(
      csvProblemText({ code, ...place }).startsWith(words),
      csvProblemText({ code, ...place }),
    )
  }
  const blank = csvProblemText({ code: 'outside', row: 2, column: 'G', cell: '' })
  assert.ok(blank.startsWith('Row 2, G: this row has more cells than row 1.'), blank)
  assert.equal(
    csvProblemText({ code: 'noPeople' }),
    'There are no people in it, only column names.',
  )
})

const actual = (id: string, name = id): ActualPlan => ({
  id,
  name,
  type: 'actual',
  payoutsCents: { tom: 50_000, priya: 0 },
})
const withPlans = (plans: Plan[], comparePlanIds = sampleScenario.comparePlanIds): Scenario => ({
  ...sampleScenario,
  plans: [...sampleScenario.plans, ...plans],
  comparePlanIds,
})
const added = { id: 'new', name: importCsvCopy.newPlan }
/** What each plan of actual payouts holds: its id, its name, and the amounts by person. */
const paidIn = ({ plans, performers }: Scenario) =>
  plans.flatMap((plan) =>
    plan.type === 'actual'
      ? [[plan.id, plan.name, performers.flatMap(({ id }) => plan.payoutsCents[id] ?? [])]]
      : [],
  )
const goodAmounts = [500, 0, 500, 0, 500, 0, 0, 500, 0, 500].map((dollars) => dollars * 100)

test('an import puts the file’s people in place of everybody, and the team can be saved', () => {
  const next = withCsv(sampleScenario, team(goodCsv), added)
  assert.deepEqual(validate(next), [])
  assert.deepEqual(
    next.performers.map(({ id }) => id),
    Array.from({ length: 10 }, (_, i) => `person-${i + 1}`),
  )
  assert.equal(next.results.length, 30)
  assert.deepEqual(paidIn(next), [['new', 'Current bonus', goodAmounts]])
  // Everything else is as it was.
  const { performers, results, plans } = sampleScenario
  assert.deepEqual({ ...next, performers, results, plans }, sampleScenario)
  assert.deepEqual(next.plans.slice(0, 2), plans)
  // Nothing was paid, so there is no plan to add.
  const unpaid = withCsv(sampleScenario, team(one(['500', '130', '62', '4'])), added)
  assert.deepEqual(unpaid.plans, plans)
  assert.deepEqual(validate(unpaid), [])
})

test('what was paid goes into the compared plan of actual payouts, or the first, or a new one', () => {
  const [a, b] = sampleScenario.plans
  const two = [actual('before'), actual('last')]
  const cases: [Scenario, unknown][] = [
    [
      withPlans(two),
      [
        ['before', goodAmounts],
        ['last', []],
      ],
    ],
    [
      withPlans(two, [a.id, 'last']),
      [
        ['before', []],
        ['last', goodAmounts],
      ],
    ],
    [
      withPlans(two, ['last', 'before']),
      [
        ['before', []],
        ['last', goodAmounts],
      ],
    ],
  ]
  for (const [scenario, expected] of cases) {
    const next = withCsv(scenario, team(goodCsv), added)
    assert.deepEqual(
      paidIn(next).map(([id, , amounts]) => [id, amounts]),
      expected,
    )
    assert.deepEqual(validate(next), [])
    // Nobody's old amount stays behind, under any id.
    assert.doesNotMatch(JSON.stringify(next.plans), /"(tom|priya)"/)
  }
  // The names are taken already, in another letter case.
  const named = [
    { ...a, name: 'current  BONUS' },
    { ...b, name: 'Current bonus (2)' },
  ]
  const next = withCsv({ ...sampleScenario, plans: named }, team(goodCsv), added)
  assert.deepEqual(paidIn(next), [['new', 'Current bonus (3)', goodAmounts]])
  assert.deepEqual(validate(next), [])
})

test('without amounts in the file, a plan of actual payouts is left with none', () => {
  const next = withCsv(withPlans([actual('last')]), team(one(['500', '130', '62', '4'])), added)
  assert.deepEqual(paidIn(next), [['last', 'last', []]])
  assert.deepEqual(validate(next), [])
})

test('the template has the columns that a file needs, whatever the measures are called', () => {
  const names = [
    'Tickets, closed',
    '"Good"  calls',
    'Zufriedenheit für März',
    '1. Antwort; Minuten',
  ]
  const forMeasures = names.map((name) => ({ ...tickets, id: name, name }))
  const template = csvTemplate(forMeasures)
  assert.ok(
    template.startsWith('\uFEFFname,role,bonus_opportunity,actual_payout,"Tickets, closed",'),
  )
  assert.deepEqual(problems(template, forMeasures), ['  noPeople'])
  const filled = `${template}Ada Moss,Agent,500,,1,2,3,4\r\n`
  const bytes = new TextEncoder().encode(filled)
  assert.deepEqual(
    team(decodeCsv(bytes), forMeasures).results.map(({ measureId, value }) => [measureId, value]),
    names.map((name, i) => [name, i + 1]),
  )
})
