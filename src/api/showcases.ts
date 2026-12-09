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
  /** Nulo sem vídeo: uma vitrine por versão tem, a que o dono escolher. */
  videoStatus: VideoStatus | null
  videoAttempts: number
  videoError: string | null
  videoDurationMs: number | null
  /** envio.mp4 (≤ 15 MB) — o que vai para o cliente. Só quando PRONTO. */
  videoUrl: string | null
  /** Só nos vídeos antigos: os novos não guardam o master (é apagado assim que o envio fica pronto). */
  videoMasterUrl: string | null
  videoPosterUrl: string | null
  /** Quando a limpeza apagou o vídeo porque o cliente saiu do funil; nulo se não apagou. */
  videoDiscardedAt: string | null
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

/**
 * Esta é a vitrine do vídeo: entra na fila (tentativas zeradas). Se outro modelo da mesma versão
 * estava com o vídeo, o backend tira dele e apaga os arquivos.
 */
export async function requestVideo(showcaseId: string): Promise<Showcase> {
  const { data } = await api.post<Showcase>(`/api/showcases/${showcaseId}/video`)
  return data
}

/** Gera os 3 modelos numa versão nova (inclui os PNGs: leva alguns segundos). */
export async function generateShowcases(clientId: string): Promise<GenerationResult> {
  const { data } = await api.post<GenerationResult>(`/api/clients/${clientId}/showcases`, null, {
    timeout: 120_000,
  })
  return data
}
