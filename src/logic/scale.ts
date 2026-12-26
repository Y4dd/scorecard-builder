/**
 * The amounts to write along a chart's scale: round ones, from 0 to the first that covers the most. There
 * are three steps at most, so that their labels fit side by side on a phone.
 */
export function scaleSteps(mostCents: number): number[] {
  for (let power = 1; ; power *= 10) {
    for (const round of [1, 2, 2.5, 5]) {
      const step = round * power
      if (!Number.isInteger(step) || step * 3 < mostCents) continue
      return Array.from({ length: Math.ceil(mostCents / step) + 1 }, (_, i) => i * step)
    }
  }
}
