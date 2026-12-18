import type { QueueItem, QueueItemStatus, QueueReason, QueueStatus, QueueToday } from '../api/queue'

export const QUEUE_STATUS_LABELS: Record<QueueStatus, string> = {
  GERADA: 'Gerada — revise e inicie o dia',
  EM_ANDAMENTO: 'Em andamento',
  PAUSADA: 'Envios pausados',
  FECHADA: 'Fechada',
}

export const ITEM_STATUS_LABELS: Record<QueueItemStatus, string> = {
  NA_FILA: 'Na fila',
  LIBERADO: 'Liberado',
  ENVIADO: 'Enviado',
  PULADO: 'Pulado',
  ADIADO: 'Adiado',
}

export function reasonLabel(item: Pick<QueueItem, 'reason' | 'postponeCount'>): string {
  const labels: Record<QueueReason, string> = {
    ADIADO: `Adiado ${item.postponeCount}×`,
    SCORE: 'Automático',
    FIXADO: 'Fixado',
    SUBSTITUTO: 'Substituto',
  }
  return labels[item.reason]
}

/** "14:00" no fuso do dono; outro dia: "qua. 09:00". */
export function formatOwnerTime(iso: string, timeZone: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const day = new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'short' })
  const time = new Intl.DateTimeFormat('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit' }).format(date)
  if (day.format(date) === day.format(now)) return time
  const weekday = new Intl.DateTimeFormat('pt-BR', { timeZone, weekday: 'short' }).format(date)
  return `${weekday} ${time}`
}

/** "2:13" / "1:02:05" até o instante; 0 quando já passou. */
export function countdown(iso: string, now: number): string {
  const total = Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** A situação da janela do cliente, no meu horário. */
export function windowLabel(item: QueueItem, ownerTimeZone: string, now: Date = new Date()): string {
  if (item.windowOpen && item.windowClosesAt) {
    return `Janela aberta até ${formatOwnerTime(item.windowClosesAt, ownerTimeZone, now)}`
  }
  if (item.windowOpensAt) return `Janela abre ${formatOwnerTime(item.windowOpensAt, ownerTimeZone, now)}`
  return 'Sem janela na próxima semana'
}

/** "Quarta-feira, 2 de dezembro" a partir de "2026-12-02". */
export function formatQueueDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const text = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(y, m - 1, d),
  )
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** O que vem depois de "Enviados hoje 7/20": a vez de quem, quando é o próximo, pausa. */
export function queueStatusText(today: QueueToday, now: number): string | null {
  if (today.status === null) return `fila às ${today.generatesAt.slice(0, 5)}`
  if (today.status === 'PAUSADA') return 'envios pausados'
  if (today.status === 'GERADA') return 'inicie o dia'
  const released = today.items.find((item) => item.status === 'LIBERADO')
  if (released) return `liberado: ${released.businessName}`
  if (today.sentToday >= today.dailyCap) return 'limite do dia atingido'
  if (today.nextReleaseAt) {
    const at = new Date(today.nextReleaseAt).getTime()
    const next =
      at - now > 60 * 60 * 1000
        ? `próximo às ${formatOwnerTime(today.nextReleaseAt, today.ownerTimeZone, new Date(now))}`
        : `próximo em ${countdown(today.nextReleaseAt, now)}`
    // Se a janela do cliente abre ainda mais tarde, quem segura é ela.
    return today.hourlyLimited && today.nextReleaseAt === today.nextAllowedAt
      ? `limite de ${today.hourlyCap} por hora, ${next}`
      : next
  }
  return today.items.some((item) => item.status === 'NA_FILA') ? 'aguardando janela' : 'fila vazia'
}
