/** A plan's bar in miniature, or an empty space of the same size. It only repeats what text says. */
export function Swatch({ plan }: { plan: 0 | 1 | undefined }) {
  return (
    <svg class="swatch" width="12" height="12" aria-hidden="true">
      {plan !== undefined && <rect class={`bar-${plan}`} x={1} y={1} width={10} height={10} />}
    </svg>
  )
}
