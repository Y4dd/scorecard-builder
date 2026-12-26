import { ImportCsv } from '../components/ImportCsv.tsx'
import { peopleCopy } from '../copy/people.ts'
import type { ScreenProps } from './props.ts'
import './people.css'

export function People({ heading, ...team }: ScreenProps) {
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {peopleCopy.title}
      </h2>
      <ImportCsv {...team} />
    </>
  )
}
