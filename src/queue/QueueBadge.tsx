import { NavLink } from 'react-router'
import type { QueueToday } from '../api/queue'
import { queueStatusText } from './format'
import { useNow } from './useQueueToday'
import styles from './Queue.module.css'

/** Contador fixo no topo (HANDOFF §4.9): "Enviados hoje 7/20 · próximo em 2:13". */
export function QueueBadge({ today }: { today: QueueToday }) {
  const now = useNow()
  const released = today.items.some((item) => item.status === 'LIBERADO')
  const className = [styles.badge, released ? styles.badgeReleased : '', today.brakeActive ? styles.badgeBrake : '']
    .filter(Boolean)
    .join(' ')
  return (
    <NavLink to="/fila" className={className} aria-label="Fila do dia">
      Enviados hoje {today.sentToday}/{today.dailyCap}
      <span className={styles.badgeDetail}> · {queueStatusText(today, now)}</span>
    </NavLink>
  )
}
