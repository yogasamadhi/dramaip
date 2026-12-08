import {
  forwardRef, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react'
import clsx from 'clsx'
import './FormControls.css'

/** Render a multi-line text input; attributes pass through to the native textarea. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({
  className, ...props
}, ref) {
  return <textarea ref={ref} className={clsx("dr-form-controls-textarea", className)} {...props} />
})

/**
 * Render a labeled form field around one control.
 * @param props.label - localized label; `htmlFor` ties it to the control.
 * @param props.hint - helper text shown when there is no error.
 * @param props.error - validation message; replaces the hint.
 * @param props.required - marks the label as required.
 * @returns the field element.
 */
export function Field(props: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  htmlFor?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={clsx("dr-form-controls-field", props.className)}>
      <label htmlFor={props.htmlFor} className="dr-form-controls-label">
        {props.label}
        {props.required ? <span className="dr-form-controls-required" aria-hidden="true">*</span> : null}
      </label>
      {props.children}
      {props.error
        ? <p className="dr-form-controls-error">{props.error}</p>
        : props.hint ? <p className="dr-form-controls-hint">{props.hint}</p> : null}
    </div>
  )
}

/**
 * Render a styled native select for forms that rely on platform select
 * semantics (combobox role, type-ahead, `selectOption` automation).
 */
export const NativeSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function NativeSelect({
  className, ...props
}, ref) {
  return <select ref={ref} className={clsx("dr-form-controls-native", className)} {...props} />
})

export type SelectOption = {
  value: string
  label: ReactNode
  group?: string
  disabled?: boolean
}

export type SelectProps = {
  options: readonly SelectOption[]
  value?: string
  defaultValue?: string
  placeholder?: string
  onValueChange?(value: string): void
  disabled?: boolean
  required?: boolean
  name?: string
  id?: string
  className?: string
  'aria-label'?: string
}

/** A platform select with grouped, disabled and empty-valued choices. */
export function Select({
  options, value, defaultValue, placeholder, onValueChange, disabled, required, name, id, className,
  'aria-label': ariaLabel,
}: SelectProps) {
  const groups: { label: string | undefined, options: SelectOption[] }[] = []
  for (const option of options) {
    const last = groups.at(-1)
    if (last !== undefined && last.label === option.group) last.options.push(option)
    else groups.push({ label: option.group, options: [option] })
  }
  const renderOption = (option: SelectOption) =>
    <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>

  return <NativeSelect
    id={id}
    name={name}
    aria-label={ariaLabel}
    className={className}
    disabled={disabled}
    required={required}
    value={value}
    defaultValue={value === undefined ? defaultValue ?? (placeholder === undefined ? undefined : '') : undefined}
    onChange={event => { onValueChange?.(event.currentTarget.value) }}
  >
    {placeholder !== undefined && !options.some(option => option.value === '') && <option value="" disabled hidden>{placeholder}</option>}
    {groups.map((group, index) => group.label === undefined
      ? group.options.map(renderOption)
      : <optgroup key={index} label={group.label}>{group.options.map(renderOption)}</optgroup>)}
  </NativeSelect>
}
