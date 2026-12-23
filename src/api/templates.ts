import { api } from './client'

/**
 * Primeiro contato, um texto por jeito: AMOSTRA (com imagem), CONVITE (só texto), AMOSTRA_VIDEO (com vídeo).
 * SITE_FORA_DO_AR = o de quem tem no Google o link de um site que não existe mais; sai sozinho, só texto.
 * SEM_HORARIO = o de quem tem a ficha do Google sem horário; sai como o de cima.
 * BENEFICIOS_* = a frase com os motivos para ter o site, que vai depois da imagem / do vídeo.
 * PROPOSTA = nível e preço; tem variáveis só dela (pacote, itens, valores).
 */
export type TemplatePurpose =
  | 'AMOSTRA'
  | 'CONVITE'
  | 'AMOSTRA_VIDEO'
  | 'SITE_FORA_DO_AR'
  | 'SEM_HORARIO'
  | 'VIDEO'
  | 'BENEFICIOS_AMOSTRA'
  | 'BENEFICIOS_VIDEO'
  | 'PROPOSTA'

export interface MessageTemplate {
  id: string
  locale: string
  purpose: TemplatePurpose
  name: string
  body: string
  isDefault: boolean
  updatedAt: string
}

export type TemplateInput = Omit<MessageTemplate, 'id' | 'updatedAt'>

export interface TemplatePreview {
  text: string
  unknownVariables: string[]
  variables: string[]
}

export async function listTemplates(): Promise<MessageTemplate[]> {
  const { data } = await api.get<MessageTemplate[]>('/api/message-templates')
  return data
}

export async function createTemplate(input: TemplateInput): Promise<MessageTemplate> {
  const { data } = await api.post<MessageTemplate>('/api/message-templates', input)
  return data
}

export async function updateTemplate(id: string, input: TemplateInput): Promise<MessageTemplate> {
  const { data } = await api.put<MessageTemplate>(`/api/message-templates/${id}`, input)
  return data
}

export async function deleteTemplate(id: string): Promise<void> {
  await api.delete(`/api/message-templates/${id}`)
}

export async function previewTemplate(body: string, purpose: TemplatePurpose): Promise<TemplatePreview> {
  const { data } = await api.post<TemplatePreview>('/api/message-templates/preview', { body, purpose })
  return data
}
