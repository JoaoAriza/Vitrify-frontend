import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { logout } from '../api/auth'
import { useMe } from '../auth/useMe'
import { QueueBadge } from '../queue/QueueBadge'
import { useQueueToday, useReleaseNotifications } from '../queue/useQueueToday'
import { NAV_ICONS, type NavIcon } from './navIcons'
import styles from './AppLayout.module.css'

const SECTIONS: { to: string; label: string; icon: NavIcon; end?: boolean }[] = [
  { to: '/', label: 'Painel', icon: 'painel', end: true },
  { to: '/buscas', label: 'Buscas', icon: 'buscas' },
  { to: '/fila', label: 'Fila do dia', icon: 'fila' },
  { to: '/respostas', label: 'Respostas', icon: 'respostas' },
  { to: '/clientes', label: 'Clientes', icon: 'clientes' },
  { to: '/relatorios', label: 'Relatórios', icon: 'relatorios' },
]

/** A logo volta para o topo da página (sem animação para quem pediu menos movimento). */
function scrollToTop() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

/**
 * Casca do app: topo fixo (logo, contador da fila, Configurações e a conta) e as telas num menu
 * lateral estreito, só com os ícones, que abre com os nomes quando o mouse (ou o Tab) passa por ele.
 */
export function AppLayout() {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  // Contador e notificação em qualquer tela: a fila libera o próximo enquanto eu faço outra coisa.
  const queue = useQueueToday()
  useReleaseNotifications(queue.data)

  const signOut = useMutation({
    mutationFn: logout,
    // Mesmo se o logout falhar (sessão já expirada), a tela volta para o login.
    onSettled: () => {
      queryClient.clear()
      navigate('/login', { replace: true })
    },
  })

  const sideClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.sideLink} ${styles.sideLinkActive}` : styles.sideLink
  const topClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.topLink} ${styles.topLinkActive}` : styles.topLink

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <button type="button" className={styles.brand} onClick={scrollToTop} title="Voltar ao topo">
          <img src="/favicon.svg" alt="" width={24} height={24} />
          Vitrify
        </button>
        <div className={styles.tools}>
          {queue.data && <QueueBadge today={queue.data} />}
          <NavLink to="/configuracoes" className={topClass}>
            Configurações
          </NavLink>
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

      <div className={styles.body}>
        <nav className={styles.side} aria-label="Principal">
          <ul className={styles.sidePanel}>
            {SECTIONS.map((section) => (
              <li key={section.to}>
                {/* O nome fica transparente com o menu fechado: o aria-label garante o nome do link. */}
                <NavLink to={section.to} end={section.end} className={sideClass} aria-label={section.label}>
                  <span className={styles.sideIcon} aria-hidden="true">
                    {NAV_ICONS[section.icon]}
                  </span>
                  <span className={styles.sideLabel}>{section.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
