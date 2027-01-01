// Numbers as people write them, in a field or in a file.

export type Mark = '.' | ','

const numbers: Record<Mark, RegExp> = {
  '.': /^(?=.*\d)(-?)\$? *(\d+|[1-9]\d{0,2}(?:,\d{3})+)?(?:\.(\d+))?$/,
  ',': /^(?=.*\d)(-?)\$? *(\d+|[1-9]\d{0,2}(?:\.\d{3})+)?(?:,(\d+))?$/,
}

/** "$1,250.50" as "1250.50" when a period is the decimal mark, or undefined when it isn't a number then. */
export function digits(cell: string, mark: Mark): string | undefined {
  // With a minus sign as this app writes it.
  const typed = cell.replace('−', '-')
  // How Excel's accounting format writes a zero.
  if (/^\$ *-$/.test(typed)) return '0'
  const [found, sign, whole = '0', decimals] = numbers[mark].exec(typed) ?? []
  if (found === undefined) return undefined
  return sign + whole.replace(/\D/g, '') + (decimals ? `.${decimals}` : '')
}

export const withoutPercent = (cell: string) => cell.replace(/\s*%$/, '')

/** Moves the decimal point to the left, so 2 turns cents into dollars. Exact, as readTyped is. */
export function movePoint(value: number, places: number): number {
  const [digits, exponent] = value.toExponential().split('e')
  return Number(`${digits}e${Number(exponent) - places}`)
}

/** Every digit that counts, so without zeros at either end. */
const kept = (plain: string) => plain.replace(/[-.]/g, '').replace(/^0+|0+$/g, '')

/**
 * What was typed in a field: a number, null when there is nothing, or NaN when it isn't a number yet.
 * `places` moves the decimal point, so 2 reads dollars as cents. It never rounds: "4.123" is 412.3
 * cents, and a number with more digits than the computer can hold is NaN.
 */
export function readTyped(text: string, places = 0, percent = false): number | null {
  const typed = text.trim()
  if (typed === '') return null
  const plain = digits(percent ? withoutPercent(typed) : typed, '.')
  if (plain === undefined) return Number.NaN
  if (kept(Number(plain).toExponential().split('e')[0]) !== kept(plain)) return Number.NaN
  // By moving the point in the text, because 4.35 * 100 is 434.99999999999994. Never -0.
  return Number(`${plain}e${places}`) || 0
}
