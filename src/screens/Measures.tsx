import { measuresCopy } from '../copy/measures.ts'
import type { ScreenProps } from './props.ts'
import './measures.css'

export function Measures({ heading }: ScreenProps) {
  return (
    <h2 ref={heading} tabIndex={-1}>
      {measuresCopy.title}
    </h2>
  )
}
