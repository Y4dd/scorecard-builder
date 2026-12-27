/** Scrolls as little as it takes to have all of it in view, clear of what `scroll-padding` keeps free. */
export const show = (el: Element) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' })

/** Where headings, names or a line stay in view: Playwright's WebKit leaves what gets the focus from the
 * keyboard under them. */
export function showFocused({ key, target }: Pick<KeyboardEvent, 'key' | 'target'>) {
  if (key === 'Enter' || key === 'Tab') show(target as Element)
}
