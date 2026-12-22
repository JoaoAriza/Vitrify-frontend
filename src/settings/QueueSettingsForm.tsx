import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { QUEUE_KEY } from '../api/queue'
import { updateQueueSettings, type Settings, type Slot, type Weekday } from '../api/settings'
import forms from '../styles/forms.module.css'
import styles from './QueueSettingsForm.module.css'

const WEEK: { code: Weekday; label: string }[] = [
  { code: 'MON', label: 'Seg' },
  { code: 'TUE', label: 'Ter' },
  { code: 'WED', label: 'Qua' },
  { code: 'THU', label: 'Qui' },
  { code: 'FRI', label: 'Sex' },
  { code: 'SAT', label: 'Sáb' },
  { code: 'SUN', label: 'Dom' },
]
const MAX_SLOTS = 4

/** Fusos para o autocompletar (o campo aceita qualquer nome IANA). */
const TIME_ZONES: string[] =
  typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['America/Sao_Paulo']

interface Values {
  clientDays: Weekday[]
  clientSlots: Slot[]
  ownerTimeZone: string
  ownerDays: Weekday[]
  ownerSlots: Slot[]
  queueGenerationTime: string
  diversityMaxPct: string
  brakeRefusalPct: string
  brakeBlockCount: string
}

function valuesOf(s: Settings): Values {
  return {
    clientDays: s.clientWindow.days,
    clientSlots: s.clientWindow.slots,
    ownerTimeZone: s.ownerAvailability.timeZone,
    ownerDays: s.ownerAvailability.days,
    ownerSlots: s.ownerAvailability.slots,
    queueGenerationTime: s.queueGenerationTime,
    diversityMaxPct: String(s.diversityMaxPct),
    brakeRefusalPct: String(s.brakeRefusalPct),
    brakeBlockCount: String(s.brakeBlockCount),
  }
}

/** Erro do backend (chave "clientWindow.slots"…) → campo da tela. */
const FIELD_OF: Record<string, keyof Values> = {
  'clientWindow.days': 'clientDays',
  'clientWindow.slots': 'clientSlots',
  'ownerAvailability.timeZone': 'ownerTimeZone',
  'ownerAvailability.days': 'ownerDays',
  'ownerAvailability.slots': 'ownerSlots',
  queueGenerationTime: 'queueGenerationTime',
  diversityMaxPct: 'diversityMaxPct',
  brakeRefusalPct: 'brakeRefusalPct',
  brakeBlockCount: 'brakeBlockCount',
}

/** Fila do dia (HANDOFF §4.8/§4.9): janelas, horário de geração, diversificação e freio. */
export function QueueSettingsForm({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState<Values>(() => valuesOf(settings))
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setSaved(false)
  }

  const save = useMutation({
    mutationFn: (v: Values) =>
      updateQueueSettings({
        clientWindow: { days: v.clientDays, slots: v.clientSlots },
        ownerAvailability: { timeZone: v.ownerTimeZone.trim(), days: v.ownerDays, slots: v.ownerSlots },
        queueGenerationTime: v.queueGenerationTime,
        diversityMaxPct: Number(v.diversityMaxPct),
        // Vazio não é 0 (que tira as recusas do freio): NaN vira null no JSON, e o backend acusa o campo.
        brakeRefusalPct: v.brakeRefusalPct.trim() === '' ? NaN : Number(v.brakeRefusalPct),
        brakeBlockCount: Number(v.brakeBlockCount),
      }),
    onMutate: () => {
      setErrors({})
      setFormError(null)
      setSaved(false)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings'], updated)
      queryClient.invalidateQueries({ queryKey: QUEUE_KEY })
      queryClient.invalidateQueries({ queryKey: ['contact-preview'] })
      setValues(valuesOf(updated))
      setSaved(true)
    },
    onError: (error) => {
      const problem = toProblem(error)
      const mapped: Partial<Record<keyof Values, string>> = {}
      for (const [key, message] of Object.entries(problem.errors)) {
        const field = FIELD_OF[key]
        if (field) mapped[field] = message
      }
      setErrors(mapped)
      setFormError(problem.detail)
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(values)
  }

  return (
    <form className={forms.form} onSubmit={submit} noValidate>
      {saved && (
        <p className={forms.success} role="status">
          Fila do dia salva.
        </p>
      )}
      {formError && (
        <p className={forms.alert} role="alert">
          {formError}
        </p>
      )}

      <fieldset className={styles.group}>
        <legend className={forms.label}>Janela padrão do cliente (no fuso de cada cliente)</legend>
        <span className={forms.hint}>
          Quem tem horário de funcionamento no cadastro recebe enquanto está aberto. Esta janela vale para quem não tem.
        </span>
        <Days name="clientDays" value={values.clientDays} onChange={(d) => set('clientDays', d)} error={errors.clientDays} />
        <Slots name="Janela do cliente" value={values.clientSlots} onChange={(s) => set('clientSlots', s)} error={errors.clientSlots} />
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={forms.label}>Minha disponibilidade</legend>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="ownerTimeZone">
            Meu fuso
          </label>
          <input
            id="ownerTimeZone"
            className={forms.input}
            list="time-zones"
            value={values.ownerTimeZone}
            onChange={(e) => set('ownerTimeZone', e.target.value)}
            aria-invalid={errors.ownerTimeZone ? true : undefined}
          />
          <datalist id="time-zones">
            {TIME_ZONES.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
          <span className={forms.hint}>Define o “hoje” da fila e do limite diário.</span>
          {errors.ownerTimeZone && <span className={forms.error}>{errors.ownerTimeZone}</span>}
        </div>
        <Days name="ownerDays" value={values.ownerDays} onChange={(d) => set('ownerDays', d)} error={errors.ownerDays} />
        <Slots name="Minha disponibilidade" value={values.ownerSlots} onChange={(s) => set('ownerSlots', s)} error={errors.ownerSlots} />
      </fieldset>

      <div className={styles.numbers}>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="queueGenerationTime">
            Gerar a fila às
          </label>
          <input
            id="queueGenerationTime"
            type="time"
            className={forms.input}
            value={values.queueGenerationTime}
            onChange={(e) => set('queueGenerationTime', e.target.value)}
          />
          {errors.queueGenerationTime && <span className={forms.error}>{errors.queueGenerationTime}</span>}
        </div>
        <NumberField
          id="diversityMaxPct"
          label="Máx. da mesma categoria na mesma cidade (% do limite)"
          value={values.diversityMaxPct}
          onChange={(v) => set('diversityMaxPct', v)}
          error={errors.diversityMaxPct}
        />
        <NumberField
          id="brakeRefusalPct"
          label="Freio: % de recusas em 7 dias (0 = não contam)"
          value={values.brakeRefusalPct}
          onChange={(v) => set('brakeRefusalPct', v)}
          error={errors.brakeRefusalPct}
        />
        <NumberField
          id="brakeBlockCount"
          label="Freio: bloqueios/denúncias em 7 dias"
          value={values.brakeBlockCount}
          onChange={(v) => set('brakeBlockCount', v)}
          error={errors.brakeBlockCount}
        />
      </div>
      <span className={forms.hint}>
        O freio corta o limite diário pela metade por 7 dias. Bloqueio e denúncia sempre contam. Com o percentual acima
        de 0, contam também “sem interesse”, “recebe muitas ofertas” e “faz com IA”, a partir de 5 respostas na semana.
      </span>

      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar fila do dia'}
        </button>
      </div>
    </form>
  )
}

function Days({ name, value, onChange, error }: { name: string; value: Weekday[]; onChange: (days: Weekday[]) => void; error?: string }) {
  const toggle = (code: Weekday) =>
    onChange(value.includes(code) ? value.filter((d) => d !== code) : WEEK.map((w) => w.code).filter((c) => c === code || value.includes(c)))
  return (
    <div className={forms.field}>
      <div className={styles.days} role="group" aria-label={name === 'clientDays' ? 'Dias do cliente' : 'Meus dias'}>
        {WEEK.map((w) => (
          <label key={w.code} className={styles.day}>
            <input type="checkbox" checked={value.includes(w.code)} onChange={() => toggle(w.code)} />
            {w.label}
          </label>
        ))}
      </div>
      {error && <span className={forms.error}>{error}</span>}
    </div>
  )
}

function Slots({ name, value, onChange, error }: { name: string; value: Slot[]; onChange: (slots: Slot[]) => void; error?: string }) {
  const update = (index: number, patch: Partial<Slot>) =>
    onChange(value.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)))
  return (
    <div className={forms.field}>
      {value.map((slot, index) => (
        <div key={index} className={styles.slot}>
          <input
            type="time"
            className={forms.input}
            aria-label={`${name}: início da faixa ${index + 1}`}
            value={slot.start}
            onChange={(e) => update(index, { start: e.target.value })}
          />
          <span>até</span>
          <input
            type="time"
            className={forms.input}
            aria-label={`${name}: fim da faixa ${index + 1}`}
            value={slot.end}
            onChange={(e) => update(index, { end: e.target.value })}
          />
          <button
            type="button"
            className={forms.linkButton}
            disabled={value.length === 1}
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            Remover
          </button>
        </div>
      ))}
      {value.length < MAX_SLOTS && (
        <button
          type="button"
          className={`${forms.linkButton} ${styles.addSlot}`}
          onClick={() => onChange([...value, { start: '14:00', end: '17:00' }])}
        >
          + Faixa de horário
        </button>
      )}
      {error && <span className={forms.error}>{error}</span>}
    </div>
  )
}

function NumberField({ id, label, value, onChange, error }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <div className={forms.field}>
      <label className={forms.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        className={forms.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
      />
      {error && <span className={forms.error}>{error}</span>}
    </div>
  )
}
