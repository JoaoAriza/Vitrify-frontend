import { useMemo, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { toProblem } from '../api/problem'
import {
  decideWebLink,
  discardResult,
  fetchResults,
  getSearch,
  importResult,
  importResults,
  requestWebCheck,
  type ImportOutcome,
  type ResultQuery,
  type SearchResult,
  type WebLinkKind,
} from '../api/searches'
import { PHONE_TYPE_LABELS } from '../clients/constants'
import { knownLabel, SEARCH_STATUS_LABELS, WEBSITE_LABELS, websiteLabel } from '../search/labels'
import { WebCheckStatus } from '../search/WebCheckStatus'
import { WebLinks } from '../search/WebLinks'
import forms from '../styles/forms.module.css'
import styles from '../search/Search.module.css'

type SortKey = 'score' | 'displayName' | 'rating' | 'ratingCount'

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'score', label: 'Score' },
  { key: 'displayName', label: 'Nome' },
  { key: 'rating', label: 'Nota' },
  { key: 'ratingCount', label: 'Avaliações' },
]

/** O cadastro deste negócio: importado nesta busca ou em outra (known_place). */
function clientOf(r: SearchResult): string | null {
  if (r.importedClientId) return r.importedClientId
  if (r.known && (r.known.status === 'IMPORTADO' || r.known.status === 'CONTATADO')) return r.known.clientId
  return null
}

function compare(a: SearchResult, b: SearchResult, key: SortKey): number {
  if (key === 'displayName') return a.displayName.localeCompare(b.displayName, 'pt-BR')
  return (b[key] ?? -1) - (a[key] ?? -1) // números: maior primeiro
}

/**
 * Resultados de uma busca (HANDOFF §4.2, passos 4–7): acompanha até concluir (polling de 2 s),
 * lista com badge de site, telefone, nota e score, marca quem já foi visto/contatado em buscas
 * anteriores e importa (um ou em lote) para o cadastro. Terminada a busca, continua acompanhando a
 * verificação na web de quem parece não ter site.
 */
export function SearchResultsPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState<ResultQuery | null>(null)
  const [sort, setSort] = useState<SortKey>('score')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [batch, setBatch] = useState<{ imported: ImportOutcome[]; skipped: ImportOutcome[] } | null>(null)

  const search = useQuery({
    queryKey: ['search', id],
    queryFn: () => getSearch(id),
    refetchInterval: (query) =>
      query.state.data?.status === 'RUNNING' || query.state.data?.webCheck?.running ? 2000 : false,
  })

  // Filtros começam pelos do formulário da busca; mudar aqui não gasta requisição.
  const s = search.data
  const effective: ResultQuery = filters ?? {
    semSite: s?.filters?.semSite ?? false,
    comTelefone: s?.filters?.comTelefone ?? false,
    notaMin: s?.filters?.notaMin ?? null,
    minAvaliacoes: s?.filters?.minAvaliacoes ?? null,
    descartados: false,
  }

  const results = useQuery({
    queryKey: ['search-results', id, effective, s?.status, s?.resultsCount, s?.webCheck?.checked],
    queryFn: () => fetchResults(id, effective),
    enabled: !!s,
    // A cada resultado verificado a lista é lida de novo: sem isto, ela piscaria vazia.
    placeholderData: keepPreviousData,
  })

  const sorted = useMemo(
    () => [...(results.data ?? [])].sort((a, b) => compare(a, b, sort) || b.score - a.score),
    [results.data, sort],
  )

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['search-results', id] })
    queryClient.invalidateQueries({ queryKey: ['search', id] })
    queryClient.invalidateQueries({ queryKey: ['clients'] })
  }

  const importOne = useMutation({
    mutationFn: (resultId: string) => importResult(id, resultId),
    onMutate: () => setError(null),
    onSuccess: ({ clientId }) => {
      refresh()
      navigate(`/clientes/${clientId}`) // completar o cadastro (tema, foto, serviços)
    },
    onError: (e) => setError(toProblem(e).detail),
  })

  const importMany = useMutation({
    mutationFn: (ids: string[]) => importResults(id, ids),
    onMutate: () => {
      setError(null)
      setBatch(null)
    },
    onSuccess: (outcome) => {
      setBatch(outcome)
      setSelected(new Set())
      refresh()
    },
    onError: (e) => setError(toProblem(e).detail),
  })

  const discard = useMutation({
    mutationFn: ({ resultId, discarded }: { resultId: string; discarded: boolean }) => discardResult(resultId, discarded),
    onSuccess: refresh,
    onError: (e) => setError(toProblem(e).detail),
  })

  const webCheck = useMutation({
    mutationFn: () => requestWebCheck(id),
    onMutate: () => setError(null),
    onSuccess: (updated) => queryClient.setQueryData(['search', id], updated),
    onError: (e) => setError(toProblem(e).detail),
  })

  const decide = useMutation({
    mutationFn: ({ resultId, kind, mine }: { resultId: string; kind: WebLinkKind; mine: boolean }) =>
      decideWebLink(resultId, kind, mine),
    onMutate: () => setError(null),
    onSuccess: refresh,
    onError: (e) => {
      setError(toProblem(e).detail)
      refresh()
    },
  })

  if (search.isPending) return <p className={forms.hint}>Carregando…</p>
  if (search.isError) {
    return (
      <p className={forms.alert} role="alert">
        {toProblem(search.error).detail}
      </p>
    )
  }

  const data = search.data!
  const running = data.status === 'RUNNING'
  const importable = sorted.filter((r) => !clientOf(r) && !r.discarded && !r.doNotContact && r.phone)
  const toggle = (resultId: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(resultId)) next.delete(resultId)
      else next.add(resultId)
      return next
    })
  const setFilter = (patch: ResultQuery) => setFilters({ ...effective, ...patch })

  return (
    <section className={styles.page}>
      <div>
        <Link to="/buscas" className={forms.hint}>
          ← Buscas
        </Link>
        <h1 className={styles.title}>{data.textQuery}</h1>
        <p className={forms.hint} role="status">
          {SEARCH_STATUS_LABELS[data.status]} · {data.resultsCount} resultado(s) · {data.importedCount} importado(s) ·{' '}
          {data.requestsUsed} requisição(ões)
        </p>
        {data.deadSites > 0 && (
          <p className={forms.hint}>
            <strong>{data.deadSites} com site fora do ar</strong>: o Google tem o link, mas o endereço não existe mais. O
            primeiro contato avisa disso.
          </p>
        )}
        {data.withoutHours > 0 && (
          <p className={forms.hint}>
            <strong>{data.withoutHours} sem horário no Google</strong>: não têm site e a ficha não diz quando abrem. O
            primeiro contato avisa disso.
          </p>
        )}
        {data.outsideCity > 0 && (
          <p className={forms.hint}>
            {data.outsideCity} resultado(s) de outra cidade ficaram de fora
            {data.outsideCities.length > 0 &&
              `: ${data.outsideCities.map((c) => `${c.name} (${c.count})`).join(', ')}`}
            . O Google também acha o nome da cidade em ruas e nomes de lugares.
          </p>
        )}
        {data.status === 'DONE' && data.resultsCount === 0 && data.outsideCity > 0 && (
          <p className={forms.warning}>
            Nada em “{data.city}”.{' '}
            {data.outsideCities.length > 0
              ? `Se for a mesma cidade com outro nome, busque de novo por “${data.outsideCities[0].name}”.`
              : 'Confira a grafia da cidade.'}
          </p>
        )}
        {data.mode === 'GRADE' && data.cellsPlanned > 0 && (
          <p className={`${forms.hint} ${styles.progress}`}>
            <progress value={data.cellsDone} max={data.cellsPlanned} aria-label="Células da grade feitas" />
            <span>
              Grade: {data.cellsDone} de {data.cellsPlanned} célula(s) · {data.cellsSplit} dividida(s) ·{' '}
              {data.requestsUsed} de {data.requestBudget} requisições do teto
            </span>
          </p>
        )}
        {data.status === 'DONE' && data.webCheck && (
          <WebCheckStatus
            progress={data.webCheck}
            hidingSites={!!effective.semSite}
            busy={webCheck.isPending}
            onCheck={() => webCheck.mutate()}
          />
        )}
      </div>

      {data.error && (
        <p className={data.status === 'FAILED' ? forms.alert : forms.warning} role="alert">
          {data.error}
        </p>
      )}
      {error && (
        <p className={forms.alert} role="alert">
          {error}
        </p>
      )}
      {batch && (
        <div className={forms.success} role="status">
          {batch.imported.length} importado(s).
          {batch.skipped.length > 0 && (
            <ul className={styles.skipped}>
              {batch.skipped.map((o) => (
                <li key={o.resultId}>
                  {o.businessName}: {o.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={styles.toolbar}>
        <label className={forms.checkbox} title="Inclui quem só tem rede social e quem está com o site fora do ar">
          <input type="checkbox" checked={!!effective.semSite} onChange={(e) => setFilter({ semSite: e.target.checked })} />{' '}
          Só sem site
        </label>
        <label className={forms.checkbox}>
          <input
            type="checkbox"
            checked={!!effective.comTelefone}
            onChange={(e) => setFilter({ comTelefone: e.target.checked })}
          />{' '}
          Só com telefone
        </label>
        <label className={forms.checkbox} title="A ficha do Google não mostra o horário de funcionamento">
          <input
            type="checkbox"
            checked={!!effective.semHorario}
            onChange={(e) => setFilter({ semHorario: e.target.checked })}
          />{' '}
          Só sem horário
        </label>
        <label className={forms.checkbox}>
          Nota mín.{' '}
          <input
            type="number"
            min={0}
            max={5}
            step={0.1}
            className={`${forms.input} ${styles.small}`}
            value={effective.notaMin ?? ''}
            onChange={(e) => setFilter({ notaMin: e.target.value === '' ? null : Number(e.target.value) })}
          />
        </label>
        <label className={forms.checkbox}>
          Avaliações mín.{' '}
          <input
            type="number"
            min={0}
            className={`${forms.input} ${styles.small}`}
            value={effective.minAvaliacoes ?? ''}
            onChange={(e) => setFilter({ minAvaliacoes: e.target.value === '' ? null : Number(e.target.value) })}
          />
        </label>
        <label className={forms.checkbox}>
          <input
            type="checkbox"
            checked={!!effective.descartados}
            onChange={(e) => setFilter({ descartados: e.target.checked })}
          />{' '}
          Mostrar descartados
        </label>
        <label className={forms.checkbox}>
          Ordenar por{' '}
          <select className={`${forms.input} ${styles.small}`} value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            {SORTS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={forms.button}
          disabled={selected.size === 0 || importMany.isPending}
          onClick={() => importMany.mutate([...selected])}
        >
          Importar selecionados ({selected.size})
        </button>
      </div>

      {running && <p className={forms.hint}>Buscando no Google… a lista aparece aqui sozinha.</p>}
      {!running && sorted.length === 0 && <p className={forms.hint}>Nenhum resultado com estes filtros.</p>}

      {sorted.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.results}`}>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos os importáveis"
                    checked={importable.length > 0 && importable.every((r) => selected.has(r.id))}
                    onChange={(e) => setSelected(e.target.checked ? new Set(importable.map((r) => r.id)) : new Set())}
                  />
                </th>
                <th>Estabelecimento</th>
                <th>Telefone</th>
                <th>Site</th>
                <th>Website</th>
                <th>Nota</th>
                <th>Score</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <ResultRow
                  key={r.id}
                  result={r}
                  selected={selected.has(r.id)}
                  selectable={importable.includes(r)}
                  busy={importOne.isPending || discard.isPending || decide.isPending}
                  onToggle={() => toggle(r.id)}
                  onImport={() => importOne.mutate(r.id)}
                  onDiscard={(discarded) => discard.mutate({ resultId: r.id, discarded })}
                  onDecide={(kind, mine) => decide.mutate({ resultId: r.id, kind, mine })}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <footer className={styles.attribution}>Dados: Google Maps</footer>
    </section>
  )
}

/** O site do lugar como o Maps mostra ("padaria.com.br"), abrindo em aba nova; "—" se não tem. */
function Website({ uri }: { uri: string | null }) {
  if (!uri) return <span className={forms.hint}>—</span>
  const label = websiteLabel(uri)
  if (!label) return <span title={uri}>{uri}</span>
  return (
    <a href={uri} target="_blank" rel="noopener noreferrer" title={uri}>
      {label}
    </a>
  )
}

function ResultRow({
  result: r,
  selected,
  selectable,
  busy,
  onToggle,
  onImport,
  onDiscard,
  onDecide,
}: {
  result: SearchResult
  selected: boolean
  selectable: boolean
  busy: boolean
  onToggle: () => void
  onImport: () => void
  onDiscard: (discarded: boolean) => void
  onDecide: (kind: WebLinkKind, mine: boolean) => void
}) {
  return (
    <tr className={r.discarded ? styles.discarded : undefined}>
      <td>
        <input type="checkbox" aria-label={`Selecionar ${r.displayName}`} checked={selected} disabled={!selectable} onChange={onToggle} />
      </td>
      <td>
        <div className={styles.nameCell}>
          <strong>{r.displayName}</strong>
          {r.withoutHours && <span className={styles.known}>Sem horário no Google</span>}
          {r.known && <span className={styles.known}>{knownLabel(r.known)}</span>}
          {r.doNotContact && <span className={styles.dnc}>Não contatar</span>}
          <span className={forms.hint}>{r.formattedAddress}</span>
        </div>
      </td>
      <td>
        <div className={styles.phoneCell}>
          {r.phone ? <span className={styles.nowrap}>{r.phone}</span> : <span className={forms.hint}>sem telefone</span>}
          {r.phoneType && <span className={forms.hint}>{PHONE_TYPE_LABELS[r.phoneType] ?? r.phoneType}</span>}
        </div>
      </td>
      <td>
        <span className={`${styles.badge} ${styles[`site${r.websiteKind}`]}`}>{WEBSITE_LABELS[r.websiteKind]}</span>
      </td>
      <td className={styles.website}>
        {(r.websiteUri || !r.web) && <Website uri={r.websiteUri} />}
        {r.web && (
          <WebLinks web={r.web} name={r.displayName} busy={busy} onDecide={clientOf(r) ? undefined : onDecide} />
        )}
      </td>
      <td>
        {r.rating ?? '—'}
        <span className={forms.hint}> ({r.ratingCount ?? 0})</span>
        {r.googleMapsUri && (
          <a href={r.googleMapsUri} target="_blank" rel="noopener noreferrer" className={styles.external}>
            Maps
          </a>
        )}
      </td>
      <td>
        <strong>{r.score}</strong>
      </td>
      <td>
        <div className={styles.actions}>
        {clientOf(r) ? (
          <Link to={`/clientes/${clientOf(r)}`}>Abrir cadastro</Link>
        ) : (
          <button type="button" className={forms.buttonSecondary} disabled={busy || r.discarded || r.doNotContact || !r.phone} onClick={onImport}>
            Importar
          </button>
        )}
        {!clientOf(r) && (
          <button type="button" className={forms.linkButton} disabled={busy} onClick={() => onDiscard(!r.discarded)}>
            {r.discarded ? 'Restaurar' : 'Descartar'}
          </button>
        )}
        </div>
      </td>
    </tr>
  )
}
