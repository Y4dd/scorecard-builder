import type { ComponentChildren, Ref } from 'preact'
import { useId, useRef, useState } from 'preact/hooks'
import { numberKinds } from '../copy/fields.ts'
import './field.css'

interface FieldProps {
  label: string
  /** In a table, whose headings name it. Then only a screen reader gets the label. */
  cell?: boolean
  /** The words beside it while something is wrong: `fieldError` in src/copy/fields.ts. */
  error?: string
  /** The id of other words about it, such as the sentence under its row. */
  describedBy?: string
  field?: Ref<HTMLInputElement>
}

/** Escape in a field puts back what was there. With an explanation open over the page, it closes that first. */
export const isUndo = ({ key, isComposing }: KeyboardEvent) =>
  key === 'Escape' && !isComposing && !document.querySelector(':popover-open')

/** A field for text. What is typed goes out at each key, and is saved once the field is left (main.tsx). */
export function TextField({
  label,
  cell,
  error,
  describedBy,
  field,
  value,
  onChange,
  onLeave,
  inputMode,
}: FieldProps & {
  value: string
  onChange: (text: string) => void
  onLeave?: () => void
  inputMode?: 'decimal'
}) {
  const id = useId()
  // Half a number isn't an error, so a new one waits until the field is left. One that is already
  // there goes as soon as it is put right.
  const [waits, setWaits] = useState(false)
  const shown = waits ? undefined : error
  /** What it showed before somebody typed in it, and what they typed. The store takes the team back (main.tsx),
   * but to the team, two texts that aren't numbers are the same. */
  const typing = useRef<{ before: string; text: string } | null>(null)
  return (
    <div class={cell ? 'field cell' : 'field'}>
      {!cell && <label for={id}>{label}</label>}
      <input
        ref={field}
        id={id}
        type="text"
        aria-label={cell ? label : undefined}
        inputMode={inputMode}
        // Firefox could otherwise bring the last text back on a reload, without saving it.
        autocomplete="off"
        // Chrome's enhanced spell check would send names to Google
        // (https://support.google.com/chrome/answer/12027911).
        spellcheck={false}
        value={value}
        aria-invalid={shown ? 'true' : undefined}
        aria-describedby={
          [shown && `${id}-error`, describedBy].filter(Boolean).join(' ') || undefined
        }
        onInput={(event) => {
          if (!error) setWaits(true)
          const text = event.currentTarget.value
          typing.current = { before: typing.current?.before ?? value, text }
          onChange(text)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') typing.current = null
          // Not when another tab has changed it since.
          // shortcut: what was typed, saved from here and then changed in another tab comes back as it was before
          // both if somebody types on, clicks a box and then presses Escape, note each version if anyone does
          if (!isUndo(event) || typing.current?.text !== value) return
          onChange(typing.current.before)
          typing.current = null
        }}
        onBlur={(event) => {
          // It is still the one in use when another window takes the focus.
          if (event.currentTarget !== document.activeElement) typing.current = null
          setWaits(false)
          onLeave?.()
        }}
      />
      {shown && <p id={`${id}-error`}>{shown}</p>}
    </div>
  )
}

/** A menu. While `value` is none of its options it is blank, and `error` says to choose. */
export function SelectField({
  label,
  error,
  field,
  value,
  options,
  onCome,
  onChange,
}: {
  label: ComponentChildren
  error?: string
  field?: Ref<HTMLSelectElement>
  value: string
  options: readonly { value: string; label: string }[]
  /** Somebody comes to it, by keyboard or by pointer. Arrow keys can then choose several times. */
  onCome?: () => void
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <select
        ref={field}
        id={id}
        // Firefox could otherwise bring the last choice back on a reload, without saving it.
        autocomplete="off"
        value={value}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error && `${id}-error`}
        onFocus={onCome}
        onPointerDown={onCome}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        {!options.some((option) => option.value === value) && <option value={value} />}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p id={`${id}-error`}>{error}</p>}
    </div>
  )
}

type NumberFieldProps = FieldProps & {
  kind?: keyof typeof numberKinds
  /** Which of the team's numbers it is, by the ids of what it belongs to. No two are the same. */
  which: string
} & (
    | { optional?: false; value: number; onChange: (value: number) => void }
    /** Blank is allowed, and is null. */
    | { optional: true; value: number | null; onChange: (value: number | null) => void }
  )

/** What each field has that isn't a number, by `which`. The team holds only NaN, and a field goes with its
 * screen. */
const mistyped = new Map<string, string>()

/**
 * A field for a number. It keeps what was typed until that is a number, which goes out as NaN, and
 * never rounds. When it is left, the number is written as the app writes it elsewhere.
 */
export function NumberField({ kind = 'number', which, ...props }: NumberFieldProps) {
  const form = numberKinds[kind]
  const [typed, setTyped] = useState(mistyped.get(which) ?? null)
  const read = (text: string) => {
    const value = form.read(text)
    return value === null && !props.optional ? Number.NaN : value
  }
  const { value, error } = props
  // Another tab, or another field, can have changed the number since.
  const isTyped = typed !== null && Object.is(read(typed), value)
  const written = value === null || Number.isNaN(value) ? '' : form.write(value)
  return (
    <TextField
      {...props}
      inputMode="decimal"
      value={isTyped ? typed : written}
      onChange={(text) => {
        setTyped(text)
        const next = read(text)
        if (Number.isNaN(next)) mistyped.set(which, text)
        else mistyped.delete(which)
        if (props.optional) props.onChange(next)
        else props.onChange(next ?? Number.NaN)
      }}
      onLeave={() => {
        if (!error) setTyped(null)
      }}
    />
  )
}
