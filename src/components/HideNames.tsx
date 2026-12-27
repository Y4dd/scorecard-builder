import { compareCopy } from '../copy/compare.ts'

/** Whether names are hidden, on every screen that only shows them. */
export interface NamesHidden {
  hidden: boolean
  onChange: (hidden: boolean) => void
}

export function HideNames({ hidden, onChange }: NamesHidden) {
  return (
    <label class="hide-names">
      <input
        type="checkbox"
        // Firefox would otherwise bring the last choice back on a reload, without its effect.
        autocomplete="off"
        checked={hidden}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {compareCopy.hideNames}
    </label>
  )
}
