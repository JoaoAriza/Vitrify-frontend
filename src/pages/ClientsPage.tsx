import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { listClients, type ClientStatus } from '../api/clients'
import { toProblem } from '../api/problem'
import { STATUS_LABELS } from '../clients/constants'
import { formatDateTime } from '../contact/format'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import forms from '../styles/forms.module.css'
import styles from './ClientsPage.module.css'

/** Campo de data e hora (na hora daqui) → instante ISO. O "até" inclui o minuto escolhido. */
function toInstant(local: string, wholeMinute = false): string | undefined {
  const ms = local ? new Date(local).getTime() : Number.NaN
  if (Number.isNaN(ms)) {
    return undefined
  }
  return new Date(wholeMinute ? ms + 60_000 : ms).toISOString()
}

export function ClientsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ClientStatus | ''>('')
  const [sinceLocal, setSinceLocal] = useState('')
  const [untilLocal, setUntilLocal] = useState('')
  const [page, setPage] = useState(0)
  const q = useDebouncedValue(search.trim(), 300)
  const since = toInstant(sinceLocal)
  const until = toInstant(untilLocal, true)
  const rangeError = since && until && since >= until ? 'A data inicial precisa ser antes da final.' : null

  const clients = useQuery({
    queryKey: ['clients', { q, status, since, until, page }],
    queryFn: () => listClients({ q, status, since, until, page }),
    placeholderData: keepPreviousData,
    enabled: !rangeError,
  })

  const data = clients.data
  const filtered = Boolean(q || status || since || until)

  return (
    <section>
      <div className={styles.header}>
        <h1 className={styles.title}>Clientes</h1>
        <Link to="/clientes/novo" className={forms.button}>
          + Novo cliente
        </Link>
      </div>

      <div className={styles.filters}>
        <input
          type="search"
          className={forms.input}
          placeholder="Buscar por nome, cidade ou telefone"
          aria-label="Buscar clientes"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(0)
          }}
        />
        <select
          className={forms.input}
          aria-label="Filtrar por status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ClientStatus | '')
            setPage(0)
          }}
        >
          <option value="">Todos os status</option>
          {Object.entries(STATUS_LABELS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.dateFilters} role="group" aria-label="Data do status">
        <span className={styles.dateTitle}>Data do status</span>
        <label className={styles.dateField}>
          De
          <input
            type="datetime-local"
            className={forms.input}
            value={sinceLocal}
            onChange={(e) => {
              setSinceLocal(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <label className={styles.dateField}>
          Até
          <input
            type="datetime-local"
            className={forms.input}
            value={untilLocal}
            onChange={(e) => {
              setUntilLocal(e.target.value)
              setPage(0)
            }}
          />
        </label>
        {(sinceLocal || untilLocal) && (
          <button
            type="button"
            className={forms.buttonSecondary}
            onClick={() => {
              setSinceLocal('')
              setUntilLocal('')
              setPage(0)
            }}
          >
            Limpar datas
          </button>
        )}
      </div>

      {rangeError && (
        <p className={forms.alert} role="alert">
          {rangeError}
        </p>
      )}

      {clients.isError && (
        <p className={forms.alert} role="alert">
          {toProblem(clients.error).detail}
        </p>
      )}

      {data && data.items.length === 0 && (
        <div className={styles.empty}>
          {filtered ? (
            <p>Nenhum cliente encontrado com esse filtro.</p>
          ) : (
            <>
              <p>Nenhum cliente cadastrado ainda.</p>
              <Link to="/clientes/novo">Cadastrar o primeiro</Link>
            </>
          )}
        </div>
      )}

      {data && data.items.length > 0 && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Estabelecimento</th>
                  <th>Categoria</th>
                  <th>Cidade</th>
                  <th>Telefone</th>
                  <th>Status</th>
                  <th>Data do status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((client) => (
                  <tr key={client.id} onClick={() => navigate(`/clientes/${client.id}`)} className={styles.rowLink}>
                    <td>
                      <Link to={`/clientes/${client.id}`} onClick={(e) => e.stopPropagation()}>
                        {client.businessName}
                      </Link>
                      {client.source === 'MAPS' && <span className={styles.source}>Maps</span>}
                    </td>
                    <td>{client.category}</td>
                    <td>
                      {client.city} · {client.countryCode}
                    </td>
                    <td>
                      {client.phoneInternational}
                      {/* Com o status "WhatsApp não disponível" a etiqueta repetiria a mesma coisa. */}
                      {!client.whatsappEnabled && client.status !== 'SEM_WHATSAPP' && (
                        <span className={styles.noWhatsapp} title="Sem WhatsApp">
                          sem WhatsApp
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={styles.status} data-status={client.status}>
                        {STATUS_LABELS[client.status]}
                      </span>
                    </td>
                    <td className={styles.since}>{formatDateTime(client.statusSince)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.pagination}>
            <span className={forms.hint}>
              {data.totalItems} {data.totalItems === 1 ? 'cliente' : 'clientes'}
            </span>
            {data.totalPages > 1 && (
              <div className={forms.actions}>
                <button
                  type="button"
                  className={forms.buttonSecondary}
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Anterior
                </button>
                <span>
                  {page + 1} / {data.totalPages}
                </span>
                <button
                  type="button"
                  className={forms.buttonSecondary}
                  disabled={page + 1 >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Próxima
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
