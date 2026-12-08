import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { USAGE_KEY } from '../api/searches'
import { updateMapsLimits, type MapsLimits, type Settings } from '../api/settings'
import forms from '../styles/forms.module.css'

interface LimitField {
  name: keyof MapsLimits
  label: string
  /** Teto do .env: o campo não passa disso. */
  hardLimit: keyof Settings
  env: string
  hint: string
}

const FIELDS: LimitField[] = [
  {
    name: 'mapsMonthlyLimitEnterprise',
    label: 'Requisições de busca por mês',
    hardLimit: 'mapsHardLimit',
    env: 'MAPS_MONTHLY_LIMIT_ENTERPRISE',
    hint: 'A busca simples usa até 3 (60 resultados); a cidade inteira, o teto que você confirmar na estimativa. O Google dá 1.000 por mês grátis.',
  },
  {
    name: 'mapsMonthlyLimitEssentials',
    label: 'Consultas de Geocoding por mês',
    hardLimit: 'geocodingHardLimit',
    env: 'MAPS_MONTHLY_LIMIT_ESSENTIALS',
    hint: 'Uma por cidade na cobertura total (fica 30 dias em cache). O Google dá 10.000 por mês grátis.',
  },
  {
    name: 'mapsMonthlyLimitDetails',
    label: 'Consultas de detalhes por mês',
    hardLimit: 'detailsHardLimit',
    env: 'MAPS_MONTHLY_LIMIT_DETAILS',
    hint: 'Uma por cliente importado: traz as comodidades e a nota. Com 0, importa sem elas. O Google dá 1.000 por mês grátis.',
  },
  {
    name: 'webSearchMonthlyLimit',
    label: 'Verificações na web por mês',
    hardLimit: 'webSearchHardLimit',
    env: 'WEB_SEARCH_MONTHLY_LIMIT',
    hint: 'Uma por resultado que parece não ter site (às vezes duas), depois de cada busca. É pela Tavily, que dá 1.000 por mês grátis, sem cartão. Com 0, não usa a Tavily; para não verificar nada, ponha 0 também na Exa.',
  },
  {
    name: 'exaMonthlyLimit',
    label: 'Verificações pela Exa (reserva) por mês',
    hardLimit: 'exaHardLimit',
    env: 'EXA_MONTHLY_LIMIT',
    hint: 'Quando a Tavily diz que os créditos acabaram ou chega ao limite acima, as verificações seguem pela Exa, que dá US$ 10 por mês grátis (umas 2.000), sem cartão. Só vale com a EXA_API_KEY no .env. Com 0, fica sem reserva.',
  },
]

/** Os limites em vigor, como texto dos campos. */
function valuesOf(settings: Settings) {
  return Object.fromEntries(FIELDS.map((f) => [f.name, String(settings[f.name])])) as Record<keyof MapsLimits, string>
}

/**
 * Limites locais por mês (HANDOFF §4.2, trava de cota): as consultas ao Google e a verificação na
 * web. Dá para baixar à vontade; subir só até o teto do .env — passar disso é de propósito.
 */
export function MapsLimitForm({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState(() => valuesOf(settings))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: updateMapsLimits,
    onMutate: () => {
      setErrors({})
      setFormError(null)
      setSaved(false)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings'], updated)
      queryClient.invalidateQueries({ queryKey: USAGE_KEY })
      setValues(valuesOf(updated))
      setSaved(true)
    },
    onError: (e) => {
      const problem = toProblem(e)
      setErrors(problem.errors)
      if (Object.keys(problem.errors).length === 0) setFormError(problem.detail)
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // Vazio não é zero: o zero desliga a consulta, e apagar o campo não é pedir isso.
    const empty = FIELDS.filter((f) => values[f.name].trim() === '')
    if (empty.length > 0) {
      setSaved(false)
      setErrors(Object.fromEntries(empty.map((f) => [f.name, 'Informe o limite (0 desliga).'])))
      return
    }
    save.mutate(Object.fromEntries(FIELDS.map((f) => [f.name, Number(values[f.name])])) as unknown as MapsLimits)
  }

  return (
    <form className={forms.form} onSubmit={submit} noValidate>
      {saved && (
        <p className={forms.success} role="status">
          Limites salvos.
        </p>
      )}
      {formError && (
        <p className={forms.alert} role="alert">
          {formError}
        </p>
      )}
      {FIELDS.map((field) => {
        const hardLimit = settings[field.hardLimit] as number
        const error = errors[field.name]
        return (
          <div className={forms.field} key={field.name}>
            <label className={forms.label} htmlFor={field.name}>
              {field.label}
            </label>
            <input
              id={field.name}
              type="number"
              min={0}
              max={hardLimit}
              className={forms.input}
              value={values[field.name]}
              onChange={(e) => setValues((current) => ({ ...current, [field.name]: e.target.value }))}
              aria-invalid={error ? true : undefined}
            />
            <span className={forms.hint}>
              {field.hint} O teto daqui é {hardLimit.toLocaleString('pt-BR')} ({field.env} no .env).
            </span>
            {error && <span className={forms.error}>{error}</span>}
          </div>
        )
      })}
      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar limites'}
        </button>
      </div>
    </form>
  )
}
