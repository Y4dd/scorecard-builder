import type { ComponentChildren } from 'preact'
import type { TermId } from '../copy/terms.ts'

/** Words on a screen that contain a term a newcomer may not know. */
// Shows only the words until P1-T6 adds the explanations, which go in src/copy/terms.ts.
export function Term({ children }: { id: TermId; children: ComponentChildren }) {
  return <>{children}</>
}
