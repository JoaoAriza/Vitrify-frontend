import { get, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { WEEKDAYS } from '../constants'
import forms from '../../styles/forms.module.css'
import type { ClientFormValues } from './formModel'
import styles from './ClientForm.module.css'

const MAX_RANGES = 3

function DayRow({ index }: { index: number }) {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ClientFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: `hours.${index}.ranges` })
  const closed = useWatch({ control, name: `hours.${index}.closed` })
  const day = WEEKDAYS[index]

  return (
    <div className={styles.dayRow}>
      <strong>{day.label}</strong>
      <label className={forms.checkbox}>
        <input type="checkbox" {...register(`hours.${index}.closed`)} />
        Fechado
      </label>
      {!closed && (
        <div className={styles.ranges}>
          {fields.map((field, r) => {
            const rangeError = get(errors, `hours.${index}.ranges.${r}`) as
              | { open?: { message?: string }; close?: { message?: string } }
              | undefined
            const message = rangeError?.open?.message ?? rangeError?.close?.message
            return (
              <span key={field.id} className={styles.range}>
                <input
                  type="time"
                  className={forms.input}
                  aria-label={`${day.label}, abre`}
                  {...register(`hours.${index}.ranges.${r}.open`)}
                />
                –
                <input
                  type="time"
                  className={forms.input}
                  aria-label={`${day.label}, fecha`}
                  {...register(`hours.${index}.ranges.${r}.close`)}
                />
                {fields.length > 1 && (
                  <button
                    type="button"
                    className={forms.linkButton}
                    onClick={() => remove(r)}
                    aria-label={`Remover intervalo de ${day.label}`}
                  >
                    ×
                  </button>
                )}
                {message && <span className={forms.error}>{message}</span>}
              </span>
            )
          })}
          {fields.length < MAX_RANGES && (
            <button
              type="button"
              className={forms.linkButton}
              onClick={() => append({ open: '14:00', close: '18:00' })}
            >
              + intervalo
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function OpeningHoursEditor() {
  const { register, control } = useFormContext<ClientFormValues>()
  const enabled = useWatch({ control, name: 'hoursEnabled' })

  return (
    <div className={forms.form}>
      <label className={forms.checkbox}>
        <input type="checkbox" {...register('hoursEnabled')} />
        Informar horário de funcionamento
      </label>
      {enabled && (
        <div>
          {WEEKDAYS.map((day, index) => (
            <DayRow key={day.code} index={index} />
          ))}
          <p className={forms.hint}>Fechamento antes da abertura = vira a meia-noite (ex.: 18:00–02:00).</p>
        </div>
      )}
    </div>
  )
}
