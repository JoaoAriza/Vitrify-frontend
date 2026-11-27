import { Navigate, Outlet, useLocation } from 'react-router'
import { useMe } from './useMe'
import styles from '../styles/forms.module.css'

/** Rotas internas: sem sessão, manda para /login guardando de onde veio. */
export function RequireAuth() {
  const me = useMe()
  const location = useLocation()

  if (me.isPending) {
    return <p className={styles.centered}>Carregando…</p>
  }

  if (me.isError) {
    return (
      <div className={styles.centered} role="alert">
        <p>Não foi possível falar com o servidor. O backend está rodando?</p>
        <button type="button" className={styles.button} onClick={() => me.refetch()}>
          Tentar de novo
        </button>
      </div>
    )
  }

  if (!me.data) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }

  return <Outlet />
}
