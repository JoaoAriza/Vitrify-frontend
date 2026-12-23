import { api } from './client'
import type { FirstContactMode } from './settings'

export type QueueStatus = 'GERADA' | 'EM_ANDAMENTO' | 'PAUSADA' | 'FECHADA'
export type QueueItemStatus = 'NA_FILA' | 'LIBERADO' | 'ENVIADO' | 'PULADO' | 'ADIADO'
export type QueueReason = 'ADIADO' | 'SCORE' | 'FIXADO' | 'SUBSTITUTO'

export interface QueueItem {
  id: string
  clientId: string
  businessName: string
  category: string
  city: string
  countryCode: string
  locale: string
  clientTimeZone: string
  status: QueueItemStatus
  reason: QueueReason
  position: number
  postponeCount: number
  priorityScore: number
  releasedAt: string | null
  sentAt: string | null
  skipReason: string | null
  /** O texto que vai sair (pendentes) ou que saiu (enviados). */
  message: string | null
  showcaseId: string | null
  /** A imagem que vai junto (só no primeiro contato com imagem). */
  pngUrl: string | null
  /** O vídeo que vai junto (só no primeiro contato com vídeo, e com ele pronto). */
  videoUrl: string | null
  /** A miniatura desse vídeo. */
  videoPosterUrl: string | null
  /** A janela do cliente está aberta agora (e eu disponível). */
  windowOpen: boolean
  windowClosesAt: string | null
  /** Fechada: a próxima abertura (null = nenhuma na próxima semana). */
  windowOpensAt: string | null
  /** A janela é o horário de funcionamento do cadastro (false = a janela padrão das Configurações). */
  openingHours: boolean
  /** O que impede este cliente (além do limite e do intervalo do dia); com vídeo, também ele não estar pronto. */
  blockers: string[]
  contactId: string | null
  undoUntil: string | null
  /** Frase de benefícios para depois da imagem ou do vídeo (null sem template ou só texto). */
  followUp: string | null
  /** De que jeito sai (ou saiu) o primeiro contato. */
  firstContactMode: FirstContactMode | null
  /** O site do Google que está fora do ar e que a mensagem cita (null = mensagem normal). */
  deadSite: string | null
  /** A mensagem avisa que a ficha do Google está sem horário. */
  googleHoursMissing: boolean
  /** A ficha no Google, para conferir se o que a mensagem diz ainda vale. */
  googleMapsUri: string | null
}

/** Adiado 3 vezes: só volta se eu fixar. */
export interface QueueReview {
  clientId: string
  businessName: string
  category: string
  city: string
  postponeCount: number
}

export interface QueueToday {
  date: string
  /** null = a fila de hoje ainda não foi gerada (sai às generatesAt). */
  status: QueueStatus | null
  generatedAt: string | null
  startedAt: string | null
  generatesAt: string
  ownerTimeZone: string
  sentToday: number
  /** O limite de hoje (metade do configurado com o freio ligado). */
  dailyCap: number
  configuredCap: number
  brakeActive: boolean
  brakeReason: string | null
  nextAllowedAt: string | null
  /** Limite por hora (0 = sem). */
  hourlyCap: number
  /** Quem segura o próximo é o limite por hora, não o intervalo. */
  hourlyLimited: boolean
  /** Quando o próximo item deve ser liberado ("próximo em 2:13"). */
  nextReleaseAt: string | null
  items: QueueItem[]
  review: QueueReview[]
}

export interface QueueOpened {
  contactId: string
  itemId: string
  waUrl: string
  pngUrl: string | null
  /** Primeiro contato com vídeo: o envio.mp4, para baixar e anexar na conversa. */
  videoUrl: string | null
  message: string
  locale: string
  sentAt: string
  undoUntil: string
  followUp: string | null
  firstContactMode: FirstContactMode | null
}

export const QUEUE_KEY = ['queue', 'today'] as const

export async function fetchQueueToday(): Promise<QueueToday> {
  const { data } = await api.get<QueueToday>('/api/queue/today')
  return data
}

async function postToday(action: 'generate' | 'start' | 'pause' | 'resume'): Promise<QueueToday> {
  const { data } = await api.post<QueueToday>(`/api/queue/today/${action}`)
  return data
}

export const generateQueue = () => postToday('generate')
export const startQueue = () => postToday('start')
export const pauseQueue = () => postToday('pause')
export const resumeQueue = () => postToday('resume')

export async function skipQueueItem(itemId: string, reason?: string): Promise<QueueToday> {
  const { data } = await api.post<QueueToday>(`/api/queue/items/${itemId}/skip`, { reason: reason || null })
  return data
}

export async function replaceQueueItem(itemId: string): Promise<QueueToday> {
  const { data } = await api.post<QueueToday>(`/api/queue/items/${itemId}/replace`)
  return data
}

/** position 1 = primeiro da fila. */
export async function moveQueueItem(itemId: string, position: number): Promise<QueueToday> {
  const { data } = await api.post<QueueToday>(`/api/queue/items/${itemId}/move`, { position })
  return data
}

/** "Fixar" / "Enviar agora": põe o cliente no topo da fila de hoje, se houver vaga. */
export async function pinToQueue(clientId: string): Promise<QueueItem> {
  const { data } = await api.post<QueueItem>(`/api/queue/pin/${clientId}`)
  return data
}

/** Revalida a trava no backend e registra o envio; 409 com o motivo se não pode. */
export async function openQueueItem(itemId: string): Promise<QueueOpened> {
  const { data } = await api.post<QueueOpened>(`/api/queue/items/${itemId}/open`)
  return data
}

export async function undoQueueItem(itemId: string): Promise<QueueToday> {
  const { data } = await api.post<QueueToday>(`/api/queue/items/${itemId}/undo`)
  return data
}
