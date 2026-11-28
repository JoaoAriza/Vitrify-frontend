import { useQuery } from '@tanstack/react-query'
import { fetchHealth } from '../api/health'
import { PendingVideos } from '../outcome/PendingVideos'
import { MapsUsageSummary } from '../search/MapsUsageSummary'
import styles from './HomePage.module.css'

export function HomePage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    refetchInterval: 10_000,
  })

  let label: string
  let tone: 'ok' | 'down' | 'pending'
  if (health.isPending) {
    label = 'verificando…'
    tone = 'pending'
  } else if (health.isError) {
    label = 'fora do ar'
    tone = 'down'
  } else if (health.data === 'UP') {
    label = 'online'
    tone = 'ok'
  } else {
    label = `com problema (${health.data})`
    tone = 'down'
  }

  return (
    <section>
      <h1 className={styles.title}>Painel</h1>
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Status do sistema</h2>
        <p className={styles.row}>
          <span className={styles.dot} data-tone={tone} aria-hidden="true" />
          Backend e banco: <strong>{label}</strong>
        </p>
      </div>
      <div className={`${styles.card} ${styles.wide}`}>
        <h2 className={styles.cardTitle}>Vídeos a enviar</h2>
        <PendingVideos />
      </div>
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Google Places</h2>
        <MapsUsageSummary />
      </div>
    </section>
  )
}
