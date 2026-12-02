import type { ContactKind } from '../api/contacts'

const DATE_TIME = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const TIME = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'medium' })

export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso))
}

export function formatTime(iso: string): string {
  return TIME.format(new Date(iso))
}

export const KIND_LABELS: Record<ContactKind, string> = {
  AMOSTRA: 'Primeiro contato',
  TEXTO: 'Conversa',
  VIDEO: 'Vídeo',
  PROPOSTA: 'Proposta',
}
