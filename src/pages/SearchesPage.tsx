import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { toProblem } from '../api/problem'
import { fetchCountries } from '../api/reference'
import { createSearch, fetchPlaceTypes, listSearches, USAGE_KEY, type SearchInput } from '../api/searches'
import { formatDateTime } from '../contact/format'
import { MapsUsageSummary } from '../search/MapsUsageSummary'
import { SEARCH_STATUS_LABELS } from '../search/labels'
import forms from '../styles/forms.module.css'
import styles from '../search/Search.module.css'

const FREE_TEXT = '__livre__'

interface FormState {
  countryCode: string
  region: string
  city: string
  district: string
  type: string
  freeLabel: string
  semSite: boolean
  comTelefone: boolean
  notaMin: string
  minAvaliacoes: string
}

const INITIAL: FormState = {
  countryCode: 'BR',
  region: '',
  city: '',
  district: '',
  type: 'bakery',
  freeLabel: '',
  semSite: false,
  comTelefone: false,
  notaMin: '',
  minAvaliacoes: '',
}

/**
 * Buscar estabelecimentos no Google (HANDOFF §4.2). "Buscar" abre a aba nova AINDA DENTRO
 * do clique (senão o bloqueador de pop-up barra) e só depois cria a busca e aponta a aba
 * para os resultados.
 */
export function SearchesPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>(INITIAL)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const countries = useQuery({ queryKey: ['countries'], queryFn: fetchCountries, staleTime: Infinity })
  const types = useQuery({ queryKey: ['place-types'], queryFn: fetchPlaceTypes, staleTime: Infinity })
  const searches = useQuery({ queryKey: ['searches'], queryFn: listSearches })

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const create = useMutation({
    mutationFn: ({ input }: { input: SearchInput; tab: Window | null }) => createSearch(input),
    onMutate: () => {
      setErrors({})
      setFormError(null)
    },
    onSuccess: (search, { tab }) => {
      queryClient.invalidateQueries({ queryKey: ['searches'] })
      queryClient.invalidateQueries({ queryKey: USAGE_KEY })
      if (tab && !tab.closed) {
        tab.location.href = `/buscas/${search.id}`
      } else {
        navigate(`/buscas/${search.id}`) // pop-up bloqueado: abre aqui mesmo
      }
    },
    onError: (error, { tab }) => {
      tab?.close()
      const problem = toProblem(error)
      setErrors(problem.errors)
      setFormError(problem.detail)
      queryClient.invalidateQueries({ queryKey: USAGE_KEY })
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const curated = types.data?.find((t) => t.type === form.type)
    const input: SearchInput = {
      countryCode: form.countryCode,
      region: form.region.trim() || null,
      city: form.city.trim(),
      district: form.district.trim() || null,
      categoryLabel: form.type === FREE_TEXT ? form.freeLabel.trim() : (curated?.label.toLowerCase() ?? ''),
      placesType: form.type === FREE_TEXT ? null : form.type,
      filters: {
        semSite: form.semSite,
        comTelefone: form.comTelefone,
        notaMin: form.notaMin === '' ? null : Number(form.notaMin),
        minAvaliacoes: form.minAvaliacoes === '' ? null : Number(form.minAvaliacoes),
      },
    }
    // Sem noopener: a referência da aba é o que permite mandá-la para os resultados depois.
    const tab = window.open('/buscas/carregando', '_blank')
    create.mutate({ input, tab })
  }

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>Buscar estabelecimentos</h1>

      <div className={styles.panel}>
        <MapsUsageSummary />
      </div>

      <form className={`${styles.panel} ${forms.form}`} onSubmit={submit} noValidate>
        {formError && (
          <p className={forms.alert} role="alert">
            {formError}
          </p>
        )}
        <div className={styles.grid}>
          <div className={forms.field}>
            <label className={forms.label} htmlFor="countryCode">
              País
            </label>
            <select
              id="countryCode"
              className={forms.input}
              value={form.countryCode}
              onChange={(e) => set('countryCode', e.target.value)}
            >
              {(countries.data ?? [{ code: 'BR', name: 'Brasil' }]).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.countryCode && <span className={forms.error}>{errors.countryCode}</span>}
          </div>
          <TextField id="region" label="Estado / região" value={form.region} onChange={(v) => set('region', v)} error={errors.region} hint="Ex.: PR" />
          <TextField id="city" label="Cidade" value={form.city} onChange={(v) => set('city', v)} error={errors.city} />
          <TextField id="district" label="Bairro (opcional)" value={form.district} onChange={(v) => set('district', v)} error={errors.district} />
          <div className={forms.field}>
            <label className={forms.label} htmlFor="type">
              Tipo de estabelecimento
            </label>
            <select id="type" className={forms.input} value={form.type} onChange={(e) => set('type', e.target.value)}>
              {(types.data ?? []).map((t) => (
                <option key={t.type} value={t.type}>
                  {t.label}
                </option>
              ))}
              <option value={FREE_TEXT}>Outro (digitar)</option>
            </select>
            {errors.placesType && <span className={forms.error}>{errors.placesType}</span>}
          </div>
          {form.type === FREE_TEXT && (
            <TextField
              id="freeLabel"
              label="Qual tipo?"
              value={form.freeLabel}
              onChange={(v) => set('freeLabel', v)}
              error={errors.categoryLabel}
              hint="Busca por texto, sem filtro de tipo do Google."
            />
          )}
        </div>

        <fieldset className={styles.filters}>
          <legend className={forms.label}>Filtros da lista (dá para mudar depois, sem gastar requisição)</legend>
          <label className={forms.checkbox}>
            <input type="checkbox" checked={form.semSite} onChange={(e) => set('semSite', e.target.checked)} /> Só sem site
            (ou só rede social)
          </label>
          <label className={forms.checkbox}>
            <input type="checkbox" checked={form.comTelefone} onChange={(e) => set('comTelefone', e.target.checked)} /> Só
            com telefone
          </label>
          <TextField id="notaMin" label="Nota mínima" type="number" value={form.notaMin} onChange={(v) => set('notaMin', v)} error={errors['filters.notaMin']} />
          <TextField
            id="minAvaliacoes"
            label="Mínimo de avaliações"
            type="number"
            value={form.minAvaliacoes}
            onChange={(v) => set('minAvaliacoes', v)}
            error={errors['filters.minAvaliacoes']}
          />
        </fieldset>

        <div className={forms.actions}>
          <button type="submit" className={forms.button} disabled={create.isPending}>
            {create.isPending ? 'Buscando…' : 'Buscar'}
          </button>
          <span className={forms.hint}>Abre os resultados numa aba nova. Até 60 resultados (3 requisições).</span>
        </div>
      </form>

      <section className={styles.panel} aria-labelledby="history-title">
        <h2 id="history-title" className={styles.panelTitle}>
          Buscas anteriores
        </h2>
        {searches.data && searches.data.length === 0 && <p className={forms.hint}>Nenhuma busca ainda.</p>}
        {searches.data && searches.data.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Busca</th>
                  <th>Status</th>
                  <th>Resultados</th>
                  <th>Importados</th>
                  <th>Requisições</th>
                </tr>
              </thead>
              <tbody>
                {searches.data.map((s) => (
                  <tr key={s.id}>
                    <td>{formatDateTime(s.createdAt)}</td>
                    <td>
                      <Link to={`/buscas/${s.id}`}>{s.textQuery}</Link>
                    </td>
                    <td>{SEARCH_STATUS_LABELS[s.status]}</td>
                    <td>{s.resultsCount}</td>
                    <td>{s.importedCount}</td>
                    <td>{s.requestsUsed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}

function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  type = 'text',
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  hint?: string
  type?: string
}) {
  return (
    <div className={forms.field}>
      <label className={forms.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className={forms.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
      />
      {hint && <span className={forms.hint}>{hint}</span>}
      {error && <span className={forms.error}>{error}</span>}
    </div>
  )
}
