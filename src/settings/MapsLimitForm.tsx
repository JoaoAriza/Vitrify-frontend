import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import { USAGE_KEY } from '../api/searches'
import { updateMapsLimit, type Settings } from '../api/settings'
import forms from '../styles/forms.module.css'

/**
 * Limite local de buscas no Google (HANDOFF §4.2, trava de cota). Dá para baixar à vontade;
 * subir só até o teto do .env (MAPS_MONTHLY_LIMIT_ENTERPRISE) — passar disso é de propósito.
 */
export function MapsLimitForm({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState(String(settings.mapsMonthlyLimitEnterprise))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: (limit: number) => updateMapsLimit(limit),
    onMutate: () => {
      setError(null)
      setSaved(false)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings'], updated)
      queryClient.invalidateQueries({ queryKey: USAGE_KEY })
      setValue(String(updated.mapsMonthlyLimitEnterprise))
      setSaved(true)
    },
    onError: (e) => {
      const problem = toProblem(e)
      setError(problem.errors.mapsMonthlyLimitEnterprise ?? problem.detail)
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(Number(value))
  }

  return (
    <form className={forms.form} onSubmit={submit} noValidate>
      {saved && (
        <p className={forms.success} role="status">
          Limite salvo.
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
          aria-invalid={error ? true : undefined}
        />
        <span className={forms.hint}>
          Cada busca usa até 3 (60 resultados). O Google dá 1.000 por mês grátis; o teto daqui é{' '}
          {settings.mapsHardLimit.toLocaleString('pt-BR')} (MAPS_MONTHLY_LIMIT_ENTERPRISE no .env).
        </span>
        {error && <span className={forms.error}>{error}</span>}
      </div>
      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar limite'}
        </button>
      </div>
    </form>
  )
}
