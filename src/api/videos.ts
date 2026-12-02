import { api } from './client'

export type VideoStatus = 'PENDENTE' | 'GERANDO' | 'PRONTO' | 'ERRO'

/** Painel "Vídeos a enviar": aceitou a amostra e ainda não recebeu o vídeo. */
export interface PendingVideo {
  clientId: string
  businessName: string
  city: string
  countryCode: string
  locale: string
  acceptedAt: string | null
  showcaseId: string | null
  videoStatus: VideoStatus | null
  videoError: string | null
  /** envio.mp4 pronto. */
  ready: boolean
}

export interface SentVideo {
  contactId: string
  waUrl: string
  /** O envio.mp4 (baixar e anexar na conversa). */
  videoUrl: string
  message: string
  locale: string
  sentAt: string
  undoUntil: string
  /** Frase de benefícios para depois do vídeo (null sem template). */
  followUp: string | null
}

export const PENDING_VIDEOS_KEY = ['videos', 'pending'] as const

export async function fetchPendingVideos(): Promise<PendingVideo[]> {
  const { data } = await api.get<PendingVideo[]>('/api/videos/pending')
  return data
}

/** Fora do limite diário; 409 com o motivo se ainda não pode (sem aceite, vídeo não pronto…). */
export async function sendVideo(clientId: string): Promise<SentVideo> {
  const { data } = await api.post<SentVideo>(`/api/clients/${clientId}/send-video`)
  return data
}
