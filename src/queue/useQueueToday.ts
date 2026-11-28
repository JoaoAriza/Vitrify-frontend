import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchQueueToday, QUEUE_KEY, type QueueToday } from '../api/queue'

/** A cada 15 s: é a consulta que também faz o backend liberar o próximo (com o app aberto). */
export const QUEUE_POLL_MS = 15_000

export function useQueueToday() {
  return useQuery({ queryKey: QUEUE_KEY, queryFn: fetchQueueToday, refetchInterval: QUEUE_POLL_MS })
}

/** Date.now() que anda a cada segundo (contagem regressiva). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

/**
 * Notificação do navegador quando um item novo é liberado (HANDOFF §4.9) — o aviso que
 * chega mesmo com o WhatsApp em primeiro plano. Só avisa o que mudou: abrir a tela com um
 * item já liberado não notifica de novo.
 */
export function useReleaseNotifications(today: QueueToday | undefined) {
  const seen = useRef<string | null | undefined>(undefined)
  const released = today?.items.find((item) => item.status === 'LIBERADO') ?? null

  useEffect(() => {
    if (today === undefined) return
    const id = released?.id ?? null
    if (seen.current === undefined) {
      seen.current = id // primeira leitura: só registra
      return
    }
    if (id && id !== seen.current && notificationsSupported() && Notification.permission === 'granted') {
      new Notification('Vitrify: próximo envio liberado', {
        body: `${released!.businessName} · ${released!.city}`,
        tag: 'vitrify-queue',
      })
    }
    seen.current = id
  }, [today, released])
}
