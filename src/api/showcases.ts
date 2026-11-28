import { api } from './client'
import type { TemplateCode } from './clients'

export type VideoStatus = 'PENDENTE' | 'GERANDO' | 'PRONTO' | 'ERRO'

export interface Showcase {
  id: string
  clientId: string
  templateCode: TemplateCode
  version: number
  slug: string
  /** HTML completo, só neste PC e logado (/preview/{slug}). */
  previewUrl: string
  pngDesktopUrl: string
  pngMobileUrl: string
  zipUrl: string
  pngReady: boolean
  zipReady: boolean
  /** Nulo nos modelos sem vídeo — só o modelo preferido tem. */
  videoStatus: VideoStatus | null
  videoAttempts: number
  videoError: string | null
  videoDurationMs: number | null
  /** envio.mp4 (≤ 15 MB) — o que vai para o cliente, só depois do aceite. Só quando PRONTO. */
  videoUrl: string | null
  videoMasterUrl: string | null
  videoPosterUrl: string | null
  createdAt: string
}

export interface GenerationResult {
  version: number
  showcases: Showcase[]
  /** O que faltou (ex.: Chromium não instalado). As vitrines existem mesmo assim. */
  problems: string[]
}

/** Todas as versões, da mais nova para a mais antiga. */
export async function listShowcases(clientId: string): Promise<Showcase[]> {
  const { data } = await api.get<Showcase[]>(`/api/clients/${clientId}/showcases`)
  return data
}

/** Volta o vídeo para a fila (tentativas zeradas). */
export async function regenerateVideo(showcaseId: string): Promise<Showcase> {
  const { data } = await api.post<Showcase>(`/api/showcases/${showcaseId}/video/regenerate`)
  return data
}

/** Gera os 3 modelos numa versão nova (inclui os PNGs: leva alguns segundos). */
export async function generateShowcases(clientId: string): Promise<GenerationResult> {
  const { data } = await api.post<GenerationResult>(`/api/clients/${clientId}/showcases`, null, {
    timeout: 120_000,
  })
  return data
}
