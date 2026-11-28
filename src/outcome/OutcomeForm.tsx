import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { TemplateCode } from '../api/clients'
import { registerOutcome, type OutcomeInput, type RefusalReason } from '../api/outcomes'
import { REFUSAL_LABELS } from './labels'
import { toProblem } from '../api/problem'
import { TEMPLATES } from '../clients/constants'
import forms from '../styles/forms.module.css'
import styles from './Outcome.module.css'

type Result = OutcomeInput['result']

const RESULTS: { value: Result; label: string }[] = [
  { value: 'AMOSTRA_ACEITA', label: 'Amostra aceita' },
  { value: 'FECHADO', label: 'Fechou' },
  { value: 'RECUSOU', label: 'Recusou' },
]

interface Values {
  result: Result
  decidedOn: string
  refusalReason: RefusalReason | ''
  refusalNote: string
  dealValue: string
  currency: string
  chosenTemplate: TemplateCode | ''
  notes: string
  addToDoNotContact: boolean
}

const EMPTY: Values = {
  result: 'AMOSTRA_ACEITA',
  decidedOn: '',
  refusalReason: '',
  refusalNote: '',
  dealValue: '',
  currency: '',
  chosenTemplate: '',
  notes: '',
  addToDoNotContact: false,
}

/**
 * Registrar resultado (HANDOFF §4.6): amostra aceita (libera o vídeo), fechou (valor, moeda,
 * modelo escolhido) ou recusou (motivo; "bloqueou ou denunciou" sugere a lista não contatar).
 */
export function OutcomeForm({ clientId, onSaved }: { clientId: string; onSaved: () => void }) {
  const [v, setV] = useState<Values>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setV((current) => ({ ...current, [key]: value }))
    setSaved(null)
  }

  const save = useMutation({
    mutationFn: (values: Values) =>
      registerOutcome(clientId, {
        result: values.result,
        decidedOn: values.decidedOn || null,
        refusalReason: values.result === 'RECUSOU' && values.refusalReason ? values.refusalReason : null,
        refusalNote: values.result === 'RECUSOU' ? values.refusalNote.trim() || null : null,
        dealValue: values.result === 'FECHADO' && values.dealValue !== '' ? Number(values.dealValue) : null,
        currency: values.result === 'FECHADO' ? values.currency.trim() || null : null,
        chosenTemplate: values.result !== 'RECUSOU' && values.chosenTemplate ? values.chosenTemplate : null,
        notes: values.notes.trim() || null,
        addToDoNotContact: values.result === 'RECUSOU' && values.addToDoNotContact,
      }),
    onMutate: () => {
      setErrors({})
      setFormError(null)
      setSaved(null)
    },
    onSuccess: () => {
      setSaved(`Resultado registrado: ${RESULTS.find((r) => r.value === v.result)!.label.toLowerCase()}.`)
      setV(EMPTY)
      onSaved()
    },
    onError: (e) => {
      const problem = toProblem(e)
      setErrors(problem.errors)
      setFormError(problem.detail)
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(v)
  }

  return (
    <form className={forms.form} onSubmit={submit} noValidate aria-label="Registrar resultado">
      {saved && (
        <p className={forms.success} role="status">
          {saved}
        </p>
      )}
      {formError && (
        <p className={forms.alert} role="alert">
          {formError}
        </p>
      )}

      <fieldset className={styles.results}>
        <legend className={forms.label}>Resultado</legend>
        {RESULTS.map((r) => (
          <label key={r.value} className={forms.checkbox}>
            <input type="radio" name="result" checked={v.result === r.value} onChange={() => set('result', r.value)} />{' '}
            {r.label}
          </label>
        ))}
        {errors.result && <span className={forms.error}>{errors.result}</span>}
      </fieldset>

      <div className={styles.grid}>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="decidedOn">
            Data
          </label>
          <input id="decidedOn" type="date" className={forms.input} value={v.decidedOn} onChange={(e) => set('decidedOn', e.target.value)} />
          <span className={forms.hint}>Vazio = agora.</span>
          {errors.decidedOn && <span className={forms.error}>{errors.decidedOn}</span>}
        </div>

        {v.result === 'RECUSOU' && (
          <div className={forms.field}>
            <label className={forms.label} htmlFor="refusalReason">
              Motivo da recusa
            </label>
            <select
              id="refusalReason"
              className={forms.input}
              value={v.refusalReason}
              onChange={(e) => {
                const reason = e.target.value as RefusalReason | ''
                setV((current) => ({ ...current, refusalReason: reason, addToDoNotContact: reason === 'BLOQUEOU_OU_DENUNCIOU' }))
              }}
              aria-invalid={errors.refusalReason ? true : undefined}
            >
              <option value="">Escolha…</option>
              {Object.entries(REFUSAL_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
            {errors.refusalReason && <span className={forms.error}>{errors.refusalReason}</span>}
          </div>
        )}

        {v.result === 'FECHADO' && (
          <>
            <div className={forms.field}>
              <label className={forms.label} htmlFor="dealValue">
                Valor fechado
              </label>
              <input
                id="dealValue"
                type="number"
                min={0}
                step="0.01"
                className={forms.input}
                value={v.dealValue}
                onChange={(e) => set('dealValue', e.target.value)}
                aria-invalid={errors.dealValue ? true : undefined}
              />
              {errors.dealValue && <span className={forms.error}>{errors.dealValue}</span>}
            </div>
            <div className={forms.field}>
              <label className={forms.label} htmlFor="currency">
                Moeda
              </label>
              <input
                id="currency"
                className={forms.input}
                placeholder="a do país"
                maxLength={3}
                value={v.currency}
                onChange={(e) => set('currency', e.target.value.toUpperCase())}
              />
              {errors.currency && <span className={forms.error}>{errors.currency}</span>}
            </div>
          </>
        )}

        {v.result !== 'RECUSOU' && (
          <div className={forms.field}>
            <label className={forms.label} htmlFor="chosenTemplate">
              Modelo escolhido pelo cliente
            </label>
            <select
              id="chosenTemplate"
              className={forms.input}
              value={v.chosenTemplate}
              onChange={(e) => set('chosenTemplate', e.target.value as TemplateCode | '')}
            >
              <option value="">—</option>
              {TEMPLATES.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {v.result === 'RECUSOU' && (
        <>
          <div className={forms.field}>
            <label className={forms.label} htmlFor="refusalNote">
              Detalhe da recusa{v.refusalReason === 'OUTRO' ? ' (obrigatório)' : ''}
            </label>
            <input
              id="refusalNote"
              className={forms.input}
              value={v.refusalNote}
              onChange={(e) => set('refusalNote', e.target.value)}
              aria-invalid={errors.refusalNote ? true : undefined}
            />
            {errors.refusalNote && <span className={forms.error}>{errors.refusalNote}</span>}
          </div>
          <label className={forms.checkbox}>
            <input
              type="checkbox"
              checked={v.addToDoNotContact}
              onChange={(e) => set('addToDoNotContact', e.target.checked)}
            />{' '}
            Pôr na lista “não contatar” (pedido de parada)
          </label>
        </>
      )}

      <div className={forms.field}>
        <label className={forms.label} htmlFor="outcomeNotes">
          Observações
        </label>
        <textarea id="outcomeNotes" className={forms.input} rows={2} value={v.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>

      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Registrar resultado'}
        </button>
      </div>
    </form>
  )
}
