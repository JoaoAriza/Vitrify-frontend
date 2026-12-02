import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toProblem } from '../api/problem'
import {
  fetchTierPrices,
  fetchTiers,
  saveTierPrices,
  type CountryPrices,
  type Tier,
  type TierPrice,
} from '../api/proposals'
import { fetchCountries, type Country } from '../api/reference'
import forms from '../styles/forms.module.css'
import { derivedFromFirst } from './multipliers'
import styles from './Proposal.module.css'

const FIELDS = ['setupMin', 'setupMax', 'monthlyMin', 'monthlyMax'] as const
type Field = (typeof FIELDS)[number]
type Row = Record<Field, string>

const COLUMNS: Record<Field, string> = {
  setupMin: 'Criação, mínimo',
  setupMax: 'Criação, máximo',
  monthlyMin: 'Mensalidade, mínimo',
  monthlyMax: 'Mensalidade, máximo',
}

const EMPTY_ROW: Row = { setupMin: '', setupMax: '', monthlyMin: '', monthlyMax: '' }

function toRow(price: TierPrice | undefined): Row {
  if (!price) return EMPTY_ROW
  return {
    setupMin: String(price.setupMin),
    setupMax: String(price.setupMax),
    monthlyMin: String(price.monthlyMin),
    monthlyMax: String(price.monthlyMax),
  }
}

/** Preços por nível e por país: de onde a proposta tira a faixa e os valores iniciais. */
export function TierPricesManager() {
  const tiers = useQuery({ queryKey: ['tiers'], queryFn: fetchTiers })
  const prices = useQuery({ queryKey: ['tier-prices'], queryFn: fetchTierPrices })
  const countries = useQuery({ queryKey: ['countries'], queryFn: fetchCountries, staleTime: Infinity })
  const [code, setCode] = useState('BR')

  const failed = [tiers, prices, countries].find((q) => q.isError)
  if (failed) {
    return (
      <p className={forms.alert} role="alert">
        {toProblem(failed.error).detail}
      </p>
    )
  }
  if (!tiers.data || !prices.data || !countries.data) return <p className={forms.hint}>Carregando…</p>

  const withTable = new Set(prices.data.map((p) => p.countryCode))
  const others = countries.data.filter((c) => !withTable.has(c.code))

  return (
    <div className={forms.form}>
      <p className={forms.hint}>
        A proposta começa pelo mínimo do nível, e você pode mudar o valor em cada envio. Mudar aqui não altera as
        propostas já enviadas.
      </p>
      <div className={styles.country}>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="prices-country">
            País
          </label>
          <select
            id="prices-country"
            className={forms.input}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            <optgroup label="Com tabela">
              {prices.data.map((p) => (
                <option key={p.countryCode} value={p.countryCode}>
                  {p.countryName}
                </option>
              ))}
            </optgroup>
            <optgroup label="Sem tabela">
              {others.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>
      <CountryForm
        key={code}
        code={code}
        tiers={tiers.data}
        saved={prices.data.find((p) => p.countryCode === code)}
        country={countries.data.find((c) => c.code === code)}
      />
    </div>
  )
}

interface CountryFormProps {
  code: string
  tiers: Tier[]
  saved: CountryPrices | undefined
  country: Country | undefined
}

function CountryForm({ code, tiers, saved, country }: CountryFormProps) {
  const queryClient = useQueryClient()
  const [currency, setCurrency] = useState(saved?.currency ?? country?.currency ?? '')
  const [rows, setRows] = useState<Record<number, Row>>(() =>
    Object.fromEntries(tiers.map((t) => [t.number, toRow(saved?.prices.find((p) => p.tier === t.number))])),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const save = useMutation({
    mutationFn: () =>
      saveTierPrices(code, {
        currency: currency.trim(),
        // Linha toda vazia = país sem preço para aquele nível.
        prices: tiers
          .filter((t) => FIELDS.some((f) => rows[t.number][f].trim() !== ''))
          .map((t) => ({
            tier: t.number,
            ...Object.fromEntries(
              FIELDS.filter((f) => rows[t.number][f].trim() !== '').map((f) => [f, Number(rows[t.number][f])]),
            ),
          })),
      }),
    onMutate: () => {
      setErrors({})
      setFormError(null)
      setDone(false)
    },
    onSuccess: () => {
      setDone(true)
      queryClient.invalidateQueries({ queryKey: ['tier-prices'] })
      queryClient.invalidateQueries({ queryKey: ['proposal'] })
    },
    onError: (e) => {
      const problem = toProblem(e)
      setErrors(problem.errors)
      if (Object.keys(problem.errors).length === 0) setFormError(problem.detail)
    },
  })

  const change = (tier: number, field: Field, value: string) => {
    setRows((current) => ({ ...current, [tier]: { ...current[tier], [field]: value } }))
    setDone(false)
  }

  const first = rows[1]
  const firstReady = FIELDS.every((f) => first[f].trim() !== '' && Number(first[f]) >= 0)
  const fill = () => {
    const base = Object.fromEntries(FIELDS.map((f) => [f, Number(first[f])])) as Record<Field, number>
    setRows((current) => ({
      ...current,
      ...Object.fromEntries(derivedFromFirst(base).map((price) => [price.tier, toRow(price)])),
    }))
    setDone(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <form className={forms.form} onSubmit={submit} noValidate aria-label="Preços por nível">
      {done && (
        <p className={forms.success} role="status">
          Preços salvos.
        </p>
      )}
      {formError && (
        <p className={forms.alert} role="alert">
          {formError}
        </p>
      )}
      <div className={styles.country}>
        <div className={forms.field}>
          <label className={forms.label} htmlFor="prices-currency">
            Moeda
          </label>
          <input
            id="prices-currency"
            className={forms.input}
            maxLength={3}
            placeholder="EUR"
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value.toUpperCase())
              setDone(false)
            }}
            aria-invalid={errors.currency ? true : undefined}
          />
          {errors.currency && <span className={forms.error}>{errors.currency}</span>}
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.prices}>
          <thead>
            <tr>
              <th scope="col">Nível</th>
              {FIELDS.map((f) => (
                <th key={f} scope="col">
                  {COLUMNS[f]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tiers.map((t) => (
              <tr key={t.number}>
                <th scope="row">
                  {t.number} · {t.name}
                  <span className={styles.rowHint}>Hospedagem para você: {t.infraCost}</span>
                  {errors[`tier${t.number}`] && (
                    <span className={forms.error} role="alert">
                      {errors[`tier${t.number}`]}
                    </span>
                  )}
                </th>
                {FIELDS.map((f) => (
                  <td key={f}>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      className={forms.input}
                      aria-label={`Nível ${t.number}: ${COLUMNS[f].toLowerCase()}`}
                      value={rows[t.number][f]}
                      onChange={(e) => change(t.number, f, e.target.value)}
                      aria-invalid={errors[`tier${t.number}`] ? true : undefined}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {errors.prices && (
        <p className={forms.error} role="alert">
          {errors.prices}
        </p>
      )}

      <div className={forms.actions}>
        <button type="submit" className={forms.button} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar preços'}
        </button>
        <button type="button" className={forms.buttonSecondary} onClick={fill} disabled={!firstReady}>
          Calcular os níveis 2 a 5 pelo nível 1
        </button>
      </div>
      <p className={forms.hint}>
        O cálculo usa os multiplicadores da sua planilha (criação ×2, ×3,2, ×5 e ×8; mensalidade ×1,6, ×2,2, ×3 e ×4,5)
        e só vale depois de salvar.
      </p>
    </form>
  )
}
