import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { toProblem } from '../api/problem'
import { fetchCountries } from '../api/reference'
import {
  createSearch,
  estimateSearch,
  fetchMapsUsage,
  fetchPlaceTypes,
  listSearches,
  USAGE_KEY,
  type SearchEstimate,
  type SearchInput,
  type SearchMode,
} from '../api/searches'
import { LOCALE_LABELS } from '../clients/constants'
import { formatDateTime } from '../contact/format'
import { MapsUsageSummary } from '../search/MapsUsageSummary'
import { SEARCH_STATUS_LABELS } from '../search/labels'
import forms from '../styles/forms.module.css'
import styles from '../search/Search.module.css'

const FREE_TEXT = '__livre__'
/** Text Search Enterprise: US$ 35 a cada 1.000 depois das 1.000 grátis do mês (MapsQuota.Sku no backend). */
const TEXT_SEARCH_USD = 0.035
const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const KM = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
/** Onde o endereço usa a sigla do estado (os mesmos países do CityMatch no backend). */
const REGION_CODE: Record<string, string> = { BR: 'PR', US: 'TX', CA: 'ON', AU: 'NSW' }

interface FormState {
  mode: SearchMode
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
  mode: 'SIMPLES',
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

/** A estimativa vale para esta cidade; mudou país, estado ou cidade, estima de novo. */
function placeKey(form: FormState): string {
  return [form.countryCode, form.region.trim().toLowerCase(), form.city.trim().toLowerCase()].join('|')
}

/** Quanto passa da faixa grátis do mês se a busca usar o teto inteiro. */
function extraCost(used: number, freeTier: number, requests: number): number {
  const over = (n: number) => Math.max(0, n - freeTier)
  return Math.round((over(used + requests) - over(used)) * TEXT_SEARCH_USD * 100) / 100
}

/**
 * Buscar estabelecimentos no Google (HANDOFF §4.2). "Buscar" abre a aba nova AINDA DENTRO
 * do clique (senão o bloqueador de pop-up barra) e só depois cria a busca e aponta a aba
 * para os resultados. Na cidade inteira (grade, fase 8) o primeiro clique só estima — sem
 * requisição de busca — e a busca sai no "Confirmar", com o teto que ficou no campo.
 */
export function SearchesPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>(INITIAL)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [estimate, setEstimate] = useState<{ key: string; data: SearchEstimate } | null>(null)
  const [budget, setBudget] = useState('')

  const countries = useQuery({ queryKey: ['countries'], queryFn: fetchCountries, staleTime: Infinity })
  const types = useQuery({ queryKey: ['place-types'], queryFn: fetchPlaceTypes, staleTime: Infinity })
  const searches = useQuery({ queryKey: ['searches'], queryFn: listSearches })
  const usage = useQuery({ queryKey: USAGE_KEY, queryFn: fetchMapsUsage })

  const regionCode = REGION_CODE[form.countryCode]
  const country = countries.data?.find((c) => c.code === form.countryCode)
  const language = country?.defaultLocale?.startsWith('pt') ? undefined : LOCALE_LABELS[country?.defaultLocale ?? '']
  const grid = form.mode === 'GRADE'
  const current = grid && estimate?.key === placeKey(form) ? estimate.data : null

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
      setEstimate(null)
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

  const estimating = useMutation({
    mutationFn: ({ input }: { input: SearchInput; key: string }) => estimateSearch(input),
    onMutate: () => {
      setErrors({})
      setFormError(null)
      setEstimate(null)
    },
    onSuccess: (data, { key }) => {
      setEstimate({ key, data })
      setBudget(String(data.suggestedBudget))
      queryClient.invalidateQueries({ queryKey: USAGE_KEY }) // pode ter gastado 1 consulta de Geocoding
    },
    onError: (error) => {
      const problem = toProblem(error)
      setErrors(problem.errors)
      setFormError(problem.detail)
      queryClient.invalidateQueries({ queryKey: USAGE_KEY })
    },
  })

  const buildInput = (): SearchInput => {
    const curated = types.data?.find((t) => t.type === form.type)
    return {
      countryCode: form.countryCode,
      region: form.region.trim() || null,
      city: form.city.trim(),
      district: grid ? null : form.district.trim() || null,
      categoryLabel: form.type === FREE_TEXT ? form.freeLabel.trim() : (curated?.label.toLowerCase() ?? ''),
      placesType: form.type === FREE_TEXT ? null : form.type,
      filters: {
        semSite: form.semSite,
        comTelefone: form.comTelefone,
        notaMin: form.notaMin === '' ? null : Number(form.notaMin),
        minAvaliacoes: form.minAvaliacoes === '' ? null : Number(form.minAvaliacoes),
      },
      mode: form.mode,
      requestBudget: grid && budget !== '' ? Number(budget) : null,
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const input = buildInput()
    if (grid && !current) {
      estimating.mutate({ input, key: placeKey(form) })
      return
    }
    // Sem noopener: a referência da aba é o que permite mandá-la para os resultados depois.
    const tab = window.open('/buscas/carregando', '_blank')
    create.mutate({ input, tab })
  }

  const budgetValue = budget === '' ? 0 : Number(budget)
  const impossible = current !== null && current.remainingThisMonth < current.minRequests
  const pending = create.isPending || estimating.isPending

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
        <fieldset className={styles.filters}>
          <legend className={forms.label}>Cobertura</legend>
          <label className={forms.checkbox}>
            <input type="radio" name="mode" checked={!grid} onChange={() => set('mode', 'SIMPLES')} /> Uma busca (até 60
            resultados, 3 requisições)
          </label>
          <label className={forms.checkbox}>
            <input type="radio" name="mode" checked={grid} onChange={() => set('mode', 'GRADE')} /> Cidade inteira (grade:
            estima as requisições antes)
          </label>
        </fieldset>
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
          <TextField
            id="region"
            label="Estado / região (opcional)"
            value={form.region}
            onChange={(v) => set('region', v)}
            error={errors.region}
            hint={regionCode ? `Ex.: ${regionCode}` : 'Pode ficar vazio: país e cidade bastam.'}
          />
          <TextField id="city" label="Cidade" value={form.city} onChange={(v) => set('city', v)} error={errors.city} />
          <TextField
            id="district"
            label="Bairro (opcional)"
            value={grid ? '' : form.district}
            onChange={(v) => set('district', v)}
            error={errors.district}
            disabled={grid}
            hint={grid ? 'A grade cobre a cidade inteira.' : undefined}
          />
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
              hint={
                language
                  ? `Busca por texto: escreva em ${language.toLowerCase()}, como os negócios de lá se apresentam.`
                  : 'Busca por texto, sem filtro de tipo do Google.'
              }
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

        {current && (
          <EstimateCard
            estimate={current}
            budget={budget}
            onBudget={setBudget}
            error={errors.requestBudget}
            extraCostUsd={usage.data ? extraCost(usage.data.used, usage.data.freeTier, budgetValue) : null}
          />
        )}

        <div className={forms.actions}>
          {!grid && (
            <button type="submit" className={forms.button} disabled={pending}>
              {create.isPending ? 'Buscando…' : 'Buscar'}
            </button>
          )}
          {grid && !current && (
            <button type="submit" className={forms.button} disabled={pending}>
              {estimating.isPending ? 'Estimando…' : 'Estimar requisições'}
            </button>
          )}
          {current && (
            <>
              <button type="submit" className={forms.button} disabled={pending || impossible}>
                {create.isPending
                  ? 'Buscando…'
                  : `Confirmar e buscar (até ${budgetValue.toLocaleString('pt-BR')} requisições)`}
              </button>
              <button type="button" className={forms.buttonSecondary} onClick={() => setEstimate(null)} disabled={pending}>
                Cancelar
              </button>
            </>
          )}
          <span className={forms.hint}>
            {!grid && 'Abre os resultados numa aba nova. Até 60 resultados (3 requisições).'}
            {grid && !current && 'Mostra a grade e o teto antes de gastar qualquer requisição de busca.'}
            {current && 'Abre os resultados numa aba nova; a busca para no teto.'}
          </span>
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
                    <td>
                      {s.resultsCount}
                      {s.deadSites > 0 && <span className={forms.hint}> · {s.deadSites} com site fora do ar</span>}
                      {s.withoutHours > 0 && <span className={forms.hint}> · {s.withoutHours} sem horário no Google</span>}
                    </td>
                    <td>{s.importedCount}</td>
                    <td>
                      {s.requestsUsed}
                      {s.requestBudget != null && ` / ${s.requestBudget}`}
                    </td>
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

/** "Até N requisições — confirmar" (HANDOFF §4.2): a grade e o teto, antes de executar. */
function EstimateCard({
  estimate: e,
  budget,
  onBudget,
  error,
  extraCostUsd,
}: {
  estimate: SearchEstimate
  budget: string
  onBudget: (v: string) => void
  error?: string
  extraCostUsd: number | null
}) {
  const impossible = e.remainingThisMonth < e.minRequests
  return (
    <section className={styles.estimate} aria-labelledby="estimate-title">
      <h2 id="estimate-title" className={styles.panelTitle}>
        Estimativa: {e.formattedAddress}
      </h2>
      <p>
        Área de ~{KM.format(e.widthKm)} × {KM.format(e.heightKm)} km → grade de {e.initialCells} célula(s) de ~
        {KM.format(e.cellKm)} km.
      </p>
      <dl className={styles.figures}>
        <div>
          <dt>Mínimo</dt>
          <dd>{e.minRequests}</dd>
        </div>
        <div>
          <dt>Sem dividir nenhuma</dt>
          <dd>até {e.maxWithoutSplit}</dd>
        </div>
        <div>
          <dt>Sobram no mês</dt>
          <dd>{e.remainingThisMonth.toLocaleString('pt-BR')}</dd>
        </div>
      </dl>
      <p className={forms.hint}>
        Cada célula usa de 1 a 3 requisições (20 resultados por página). A que voltar cheia (60) é dividida em 4, até{' '}
        {e.maxDepth} níveis — é o que pode passar de {e.maxWithoutSplit}. No teto, a busca para e diz quantas células
        ficaram de fora.
      </p>
      {impossible ? (
        <p className={forms.warning} role="alert">
          Não dá: sobram {e.remainingThisMonth} requisições no mês e a grade precisa de no mínimo {e.minRequests}.
        </p>
      ) : (
        <TextField
          id="requestBudget"
          label="Teto desta busca (requisições)"
          type="number"
          value={budget}
          onChange={onBudget}
          error={error}
          hint={`Entre ${e.minRequests} e ${e.remainingThisMonth.toLocaleString('pt-BR')}. Sugestão: ${e.suggestedBudget}.`}
        />
      )}
      {!impossible && (
        <p className={forms.hint}>
          {extraCostUsd !== null &&
            (extraCostUsd === 0
              ? 'Usando o teto inteiro, fica dentro das 1.000 grátis do mês. '
              : `Usando o teto inteiro, ~${USD.format(extraCostUsd)} além das 1.000 grátis do mês. `)}
          {e.geocodingCached
            ? 'Cidade do cache: nenhuma consulta de Geocoding agora.'
            : 'Achar a cidade usou 1 consulta de Geocoding (fica 30 dias em cache).'}
        </p>
      )}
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
  disabled,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  hint?: string
  type?: string
  disabled?: boolean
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
        disabled={disabled}
      />
      {hint && <span className={forms.hint}>{hint}</span>}
      {error && <span className={forms.error}>{error}</span>}
    </div>
  )
}
