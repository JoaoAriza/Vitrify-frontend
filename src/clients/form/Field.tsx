import type { ReactNode } from 'react'
import { get, useFormContext } from 'react-hook-form'
import forms from '../../styles/forms.module.css'

interface FieldProps {
  /** Caminho no formulário — o erro é buscado por ele. */
  name: string
  label: string
  htmlFor?: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}

/** Label + controle + dica + erro do react-hook-form. */
export function Field({ name, label, htmlFor, hint, className, children }: FieldProps) {
  const {
    formState: { errors },
  } = useFormContext()
  const error = get(errors, name) as { message?: string } | undefined

  return (
    <div className={className ? `${forms.field} ${className}` : forms.field}>
      <label className={forms.label} htmlFor={htmlFor ?? name}>
        {label}
      </label>
      {children}
      {hint && <span className={forms.hint}>{hint}</span>}
      {error?.message && (
        <span className={forms.error} role="alert">
          {error.message}
        </span>
      )}
    </div>
  )
}
