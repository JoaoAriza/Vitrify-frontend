import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { listClients, type ClientStatus } from '../api/clients'
import { toProblem } from '../api/problem'
import { STATUS_LABELS } from '../clients/constants'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import forms from '../styles/forms.module.css'
import styles from './ClientsPage.module.css'

export function ClientsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ClientStatus | ''>('')
  const [page, setPage] = useState(0)
  const q = useDebouncedValue(search.trim(), 300)

  const clients = useQuery({
    queryKey: ['clients', { q, status, page }],
    queryFn: () => listClients({ q, status, page }),
    placeholderData: keepPreviousData,
  })

  const data = clients.data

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

      {clients.isError && (
        <p className={forms.alert} role="alert">
          {toProblem(clients.error).detail}
        </p>
      )}

      {data && data.items.length === 0 && (
        <div className={styles.empty}>
          {q || status ? (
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
