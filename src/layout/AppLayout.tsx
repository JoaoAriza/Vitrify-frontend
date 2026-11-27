import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { logout } from '../api/auth'
import { useMe } from '../auth/useMe'
import styles from './AppLayout.module.css'

export function AppLayout() {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const signOut = useMutation({
    mutationFn: logout,
    // Mesmo se o logout falhar (sessão já expirada), a tela volta para o login.
    onSettled: () => {
      queryClient.clear()
      navigate('/login', { replace: true })
    },
  })

  const navClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          <img src="/favicon.svg" alt="" width={24} height={24} />
          Vitrify
        </Link>
        <nav className={styles.nav} aria-label="Principal">
          <NavLink to="/" end className={navClass}>
            Painel
          </NavLink>
          <NavLink to="/clientes" className={navClass}>
            Clientes
          </NavLink>
          <NavLink to="/configuracoes" className={navClass}>
            Configurações
          </NavLink>
        </nav>
        <div className={styles.user}>
          <span className={styles.email}>{me?.email}</span>
          <button
            type="button"
            className={styles.logout}
            onClick={() => signOut.mutate()}
            disabled={signOut.isPending}
          >
            Sair
          </button>
        </div>
      </header>

      {me && !me.passwordChanged && (
        <div className={styles.banner} role="alert">
          Você ainda está usando a senha inicial do <code>.env</code>.{' '}
          <Link to="/configuracoes">Troque agora</Link>.
        </div>
      )}

      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
