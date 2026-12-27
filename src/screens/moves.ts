import { useState } from 'preact/hooks'
import type { Weighting } from '../logic/weights.ts'
import type { Scenario } from '../types.ts'

interface Moves {
  /** Whose team, measures and weights the moves started from, as text. */
  from: string
  weighting: Weighting
  /**
   * The weights the list on Compare is sorted by. They lag behind while a slider moves, so that people
   * keep their places until it is let go.
   */
  sortedBy: Weighting
}

function startAt(from: string, weights: number[]): Moves {
  const weighting = { weights }
  return { from, weighting, sortedBy: weighting }
}

/**
 * Where Compare's sliders are. It is kept outside Compare, because the screens beside it show the same
 * team: with the weights in use, or saying that they aren't the team's own (`moved`).
 */
export function useMoves({ measures }: Scenario, whose: string) {
  const start = measures.map((measure) => measure.weightTenths)
  // The moves belong to the weights they started from. When those change, on another screen or in
  // another tab, or another team or the sample takes the team's place, the sliders start again.
  const from = JSON.stringify([whose, measures.map(({ id, weightTenths }) => [id, weightTenths])])
  const [kept, setMoves] = useState<Moves>(() => startAt(from, start))
  const moves = kept.from === from ? kept : startAt(from, start)
  // Forgets the old moves, or they would come back with the old weights.
  if (moves !== kept) setMoves(moves)
  return {
    ...moves,
    /** The scenario's own weights. */
    start,
    /** The weights in use aren't the scenario's own. */
    moved: moves.weighting.weights.some((units, i) => units !== start[i]),
    onMove: (next: Weighting, letGo: boolean) =>
      // A move can end after the weights it started from are gone, and then it no longer counts.
      setMoves((now) =>
        now.from === from ? { from, weighting: next, sortedBy: letGo ? next : now.sortedBy } : now,
      ),
  }
}

export type SliderMoves = ReturnType<typeof useMoves>
