import { useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import type { TemplateCode } from '../api/clients'
import { registerOutcome, type OutcomeInput, type RefusalReason } from '../api/outcomes'
import { REFUSAL_LABELS } from './labels'
import { toProblem } from '../api/problem'
import { fetchProposalOptions } from '../api/proposals'
import { TEMPLATES } from '../clients/constants'
import { formatDateTime } from '../contact/format'
import { amountText } from '../proposal/format'
import forms from '../styles/forms.module.css'
import styles from './Outcome.module.css'

type Result = OutcomeInput['result']

const RESULTS: { value: Result; label: string; saved: string }[] = [
  { value: 'AMOSTRA_ACEITA', label: 'Amostra aceita', saved: 'amostra aceita' },
  { value: 'FECHADO', label: 'Fechou', saved: 'fechou' },
  { value: 'RECUSOU', label: 'Recusou', saved: 'recusou' },
  { value: 'SEM_WHATSAPP', label: 'WhatsApp não disponível', saved: 'WhatsApp não disponível' },
]

interface Values {
  result: Result
  decidedOn: string
  refusalReason: RefusalReason | ''
  refusalNote: string
  /** null = não mexi: vale o da última proposta. */
  tier: string | null
  dealValue: string | null
  monthlyValue: string | null
  currency: string | null
  chosenTemplate: TemplateCode | ''
  notes: string
  addToDoNotContact: boolean
}

const EMPTY: Values = {
  result: 'AMOSTRA_ACEITA',
  decidedOn: '',
  refusalReason: '',
  refusalNote: '',
  tier: null,
  dealValue: null,
  monthlyValue: null,
  currency: null,
  chosenTemplate: '',
  notes: '',
  addToDoNotContact: false,
}

/** O cliente viu a amostra: dá para dizer qual modelo ele escolheu. */
function withTemplate(result: Result): boolean {
  return result === 'AMOSTRA_ACEITA' || result === 'FECHADO'
}

/**
 * Registrar resultado (HANDOFF §4.6): amostra aceita (libera o vídeo), fechou (nível, criação,
 * mensalidade e modelo escolhido, começando pela última proposta), recusou (motivo; "bloqueou
 * ou denunciou" sugere a lista não contatar) ou WhatsApp não disponível (a mensagem não saiu).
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

  const proposal = useQuery({ queryKey: ['proposal', clientId], queryFn: () => fetchProposalOptions(clientId) })
  const last = proposal.data?.last
  const deal = {
    tier: v.tier ?? (last ? String(last.tier) : ''),
    dealValue: v.dealValue ?? amountText(last?.setup),
    monthlyValue: v.monthlyValue ?? amountText(last?.monthly),
    currency: v.currency ?? last?.currency ?? '',
  }

  const save = useMutation({
    mutationFn: (values: Values) =>
      registerOutcome(clientId, {
        result: values.result,
        decidedOn: values.decidedOn || null,
        refusalReason: values.result === 'RECUSOU' && values.refusalReason ? values.refusalReason : null,
        refusalNote: values.result === 'RECUSOU' ? values.refusalNote.trim() || null : null,
        tier: values.result === 'FECHADO' && deal.tier !== '' ? Number(deal.tier) : null,
        dealValue: values.result === 'FECHADO' && deal.dealValue !== '' ? Number(deal.dealValue) : null,
        monthlyValue: values.result === 'FECHADO' && deal.monthlyValue !== '' ? Number(deal.monthlyValue) : null,
        currency: values.result === 'FECHADO' ? deal.currency.trim() || null : null,
        chosenTemplate: withTemplate(values.result) && values.chosenTemplate ? values.chosenTemplate : null,
        notes: values.notes.trim() || null,
        addToDoNotContact: values.result === 'RECUSOU' && values.addToDoNotContact,
      }),
    onMutate: () => {
      setErrors({})
      setFormError(null)
      setSaved(null)
    },
    onSuccess: () => {
      setSaved(`Resultado registrado: ${RESULTS.find((r) => r.value === v.result)!.saved}.`)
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
              <label className={forms.label} htmlFor="tier">
                Nível
              </label>
              <select
                id="tier"
                className={forms.input}
                value={deal.tier}
                onChange={(e) => set('tier', e.target.value)}
                aria-invalid={errors.tier ? true : undefined}
              >
                <option value="">—</option>
                {proposal.data?.tiers.map((t) => (
                  <option key={t.number} value={t.number}>
                    {t.number} · {t.name}
                  </option>
                ))}
              </select>
              {errors.tier && <span className={forms.error}>{errors.tier}</span>}
            </div>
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
                value={deal.dealValue}
                onChange={(e) => set('dealValue', e.target.value)}
                aria-invalid={errors.dealValue ? true : undefined}
              />
              <span className={forms.hint}>Criação, pagamento único.</span>
              {errors.dealValue && <span className={forms.error}>{errors.dealValue}</span>}
            </div>
            <div className={forms.field}>
              <label className={forms.label} htmlFor="monthlyValue">
                Mensalidade
              </label>
              <input
                id="monthlyValue"
                type="number"
                min={0}
                step="0.01"
                className={forms.input}
                value={deal.monthlyValue}
                onChange={(e) => set('monthlyValue', e.target.value)}
                aria-invalid={errors.monthlyValue ? true : undefined}
              />
              {errors.monthlyValue && <span className={forms.error}>{errors.monthlyValue}</span>}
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
                value={deal.currency}
                onChange={(e) => set('currency', e.target.value.toUpperCase())}
              />
              {errors.currency && <span className={forms.error}>{errors.currency}</span>}
            </div>
          </>
        )}

        {withTemplate(v.result) && (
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

      {v.result === 'SEM_WHATSAPP' && (
        <p className={forms.hint}>
          O número não tem WhatsApp e a mensagem não saiu. O telefone fica marcado sem WhatsApp, e este envio não conta
          como resposta nem como recusa nos relatórios e no freio da fila. Se foi hoje, a vaga do dia volta: “Completar
          fila” traz mais um.
        </p>
      )}

      {v.result === 'FECHADO' && last && (
        <p className={forms.hint}>
          Preenchido com a proposta de {formatDateTime(last.sentAt)}: ajuste se fechou por outro valor.
        </p>
      )}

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
