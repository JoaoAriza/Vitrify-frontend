import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { USAGE_KEY } from '../api/searches'
import { updateMapsLimit, type Settings } from '../api/settings'
import forms from '../styles/forms.module.css'

/**
 * Limites locais do Google (HANDOFF §4.2, trava de cota): buscas (Text Search) e Geocoding (a
 * cobertura total da cidade). Dá para baixar à vontade; subir só até o teto do .env
 * (MAPS_MONTHLY_LIMIT_ENTERPRISE / MAPS_MONTHLY_LIMIT_ESSENTIALS) — passar disso é de propósito.
 */
export function MapsLimitForm({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState(String(settings.mapsMonthlyLimitEnterprise))
  const [geocoding, setGeocoding] = useState(String(settings.mapsMonthlyLimitEssentials))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: ({ limit, geocodingLimit }: { limit: number; geocodingLimit: number }) =>
      updateMapsLimit(limit, geocodingLimit),
    onMutate: () => {
      setErrors({})
      setFormError(null)
      setSaved(false)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings'], updated)
      queryClient.invalidateQueries({ queryKey: USAGE_KEY })
      setValue(String(updated.mapsMonthlyLimitEnterprise))
      setGeocoding(String(updated.mapsMonthlyLimitEssentials))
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
    save.mutate({ limit: Number(value), geocodingLimit: Number(geocoding) })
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
      <div className={forms.field}>
        <label className={forms.label} htmlFor="mapsMonthlyLimitEnterprise">
          Requisições de busca por mês
        </label>
        <input
          id="mapsMonthlyLimitEnterprise"
          type="number"
          min={0}
          max={settings.mapsHardLimit}
          className={forms.input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={errors.mapsMonthlyLimitEnterprise ? true : undefined}
        />
        <span className={forms.hint}>
          A busca simples usa até 3 (60 resultados); a cidade inteira, o teto que você confirmar na estimativa. O Google
          dá 1.000 por mês grátis; o teto daqui é {settings.mapsHardLimit.toLocaleString('pt-BR')}{' '}
          (MAPS_MONTHLY_LIMIT_ENTERPRISE no .env).
        </span>
        {errors.mapsMonthlyLimitEnterprise && <span className={forms.error}>{errors.mapsMonthlyLimitEnterprise}</span>}
      </div>
      <div className={forms.field}>
        <label className={forms.label} htmlFor="mapsMonthlyLimitEssentials">
          Consultas de Geocoding por mês
        </label>
        <input
          id="mapsMonthlyLimitEssentials"
          type="number"
          min={0}
          max={settings.geocodingHardLimit}
          className={forms.input}
          value={geocoding}
          onChange={(e) => setGeocoding(e.target.value)}
          aria-invalid={errors.mapsMonthlyLimitEssentials ? true : undefined}
        />
        <span className={forms.hint}>
          Uma por cidade na cobertura total (fica 30 dias em cache). O Google dá 10.000 por mês grátis; o teto daqui é{' '}
          {settings.geocodingHardLimit.toLocaleString('pt-BR')} (MAPS_MONTHLY_LIMIT_ESSENTIALS no .env).
        </span>
        {errors.mapsMonthlyLimitEssentials && <span className={forms.error}>{errors.mapsMonthlyLimitEssentials}</span>}
      </div>
      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar limites'}
        </button>
      </div>
    </form>
  )
}
