import { api } from './client'
import type { TemplateCode } from './clients'

export type ContactKind = 'AMOSTRA' | 'VIDEO' | 'TEXTO' | 'PROPOSTA'

export interface ShowcaseRef {
  id: string
  templateCode: TemplateCode
  version: number
  /** PNG de celular: o que vai colado na conversa. */
  pngUrl: string
}

export interface ContactPreview {
  kind: ContactKind
  locale: string
  /** null quando falta template ou remetente (o motivo está em blockers). */
  message: string | null
  /** Só na conversa (TEXTO): o link do primeiro contato nunca sai sem passar pela trava. */
  url: string | null
  canSend: boolean
  blockers: string[]
  templateId: string | null
  templateName: string | null
  showcase: ShowcaseRef | null
  phoneType: string | null
  whatsappEnabled: boolean
  sentToday: number
  dailyCap: number
  nextAllowedAt: string | null
  /** Janela do cliente fechada agora: quando abre (no relógio absoluto). */
  windowOpensAt: string | null
  windowClosesAt: string | null
  /** Freio de qualidade ligado: o motivo e até quando. */
  brakeReason: string | null
  /** Frase de benefícios para depois da imagem / do vídeo (null sem template). */
  followUp: string | null
  /** Primeiro contato sem imagem: a mensagem pede para mandar o vídeo (Configurações). */
  textOnly: boolean
}

export interface SentContact {
  contactId: string
  kind: ContactKind
  url: string
  message: string
  locale: string
  showcase: ShowcaseRef | null
  sentAt: string
  undoUntil: string
  /** Frase de benefícios para copiar depois da mídia (null sem template ou na conversa). */
  followUp: string | null
  /** Só no primeiro contato: saiu sem imagem. */
  textOnly?: boolean
}

export interface ContactRecord {
  id: string
  kind: ContactKind
  locale: string
  message: string
  showcaseId: string | null
  templateId: string | null
  sentAt: string
  undone: boolean
  undoUntil: string
  followUp: string | null
  /** Primeiro contato que saiu sem imagem. */
  textOnly: boolean
}

export async function fetchContactPreview(
  clientId: string,
  kind: ContactKind,
  options: { templateId?: string | null } = {},
): Promise<ContactPreview> {
  const { data } = await api.get<ContactPreview>(`/api/clients/${clientId}/contact-preview`, {
    params: { kind, templateId: options.templateId || undefined },
  })
  return data
}

/** Registra uma mensagem de conversa (TEXTO) e devolve o link. O primeiro contato sai pela Fila do dia. */
export async function sendContact(
  clientId: string,
  body: { kind: ContactKind; showcaseId?: string | null; templateId?: string | null },
): Promise<SentContact> {
  const { data } = await api.post<SentContact>(`/api/clients/${clientId}/contacts`, body)
  return data
}

export async function undoContact(contactId: string): Promise<ContactRecord> {
  const { data } = await api.post<ContactRecord>(`/api/contacts/${contactId}/undo`)
  return data
}

export async function fetchContacts(clientId: string): Promise<ContactRecord[]> {
  const { data } = await api.get<ContactRecord[]>(`/api/clients/${clientId}/contacts`)
  return data
}
