import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import styles from './ClientHeader.module.css'

interface ClientHeaderProps {
  title: string
  meta?: ReactNode
  /** Com id, mostra as abas Cadastro | Vitrines | Contato | Histórico. */
  clientId?: string
}

export function ClientHeader({ title, meta, clientId }: ClientHeaderProps) {
  const tabClass = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab)

  return (
    <div className={styles.header}>
      <Link to="/clientes" className={styles.back}>
        ← Clientes
      </Link>
      <h1 className={styles.title}>{title}</h1>
      {meta && <span className={styles.meta}>{meta}</span>}
      {clientId && (
        <nav className={styles.tabs} aria-label="Seções do cliente">
          <NavLink to={`/clientes/${clientId}`} end className={tabClass}>
            Cadastro
          </NavLink>
          <NavLink to={`/clientes/${clientId}/vitrines`} className={tabClass}>
            Vitrines
          </NavLink>
          <NavLink to={`/clientes/${clientId}/contato`} className={tabClass}>
            Contato
          </NavLink>
          <NavLink to={`/clientes/${clientId}/historico`} className={tabClass}>
            Histórico
          </NavLink>
        </nav>
      )}
    </div>
  )
}
