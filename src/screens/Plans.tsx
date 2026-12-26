import { plansCopy } from '../copy/plans.ts'
import type { ScreenProps } from './props.ts'
import './plans.css'

export function Plans({ heading }: ScreenProps) {
  return (
    <h2 ref={heading} tabIndex={-1}>
      {plansCopy.title}
    </h2>
  )
}
