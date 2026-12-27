import type { TargetedKeyboardEvent } from 'preact'

/** On a table whose headings and names stay in view: Playwright's WebKit leaves what gets the focus from the
 * keyboard under them. */
export function showFocused({ key, target }: TargetedKeyboardEvent<HTMLTableElement>) {
  if (key !== 'Enter' && key !== 'Tab') return
  ;(target as Element).scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
