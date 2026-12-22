import { api } from './client'
import type { ClientStatus, TemplateCode } from './clients'

export type OutcomeResult = 'AMOSTRA_ACEITA' | 'FECHADO' | 'RECUSOU' | 'SEM_RESPOSTA' | 'SEM_WHATSAPP'
export type RefusalReason =
  | 'JA_TEM_SITE'
  | 'PRECO'
  | 'SEM_INTERESSE'
  | 'RECEBE_MUITAS_OFERTAS'
  | 'FAZ_COM_IA'
  | 'SEM_TEMPO_AGORA'
  | 'NAO_E_O_DONO'
  | 'BLOQUEOU_OU_DENUNCIOU'
  | 'OUTRO'

export interface OutcomeInput {
  result: Exclude<OutcomeResult, 'SEM_RESPOSTA'>
  /** "2026-12-01"; vazio = agora. */
  decidedOn: string | null
  refusalReason: RefusalReason | null
  refusalNote: string | null
  /** Criação, pagamento único. */
  dealValue: number | null
  /** Vazio = a moeda do país do cliente. */
  currency: string | null
  /** Nível vendido, de 1 a 5. */
  tier: number | null
  /** 0 = deixou de ter mensalidade. */
  monthlyValue: number | null
  chosenTemplate: TemplateCode | null
  notes: string | null
  addToDoNotContact: boolean
}

export interface Outcome {
  id: string
  result: OutcomeResult
  refusalReason: RefusalReason | null
  refusalNote: string | null
  dealValue: number | null
  currency: string | null
  tier: number | null
  monthlyValue: number | null
  chosenTemplate: TemplateCode | null
  decidedAt: string
  notes: string | null
}

export type TimelineType = 'CADASTRO' | 'VITRINE' | 'FILA' | 'CONTATO' | 'RESPOSTA' | 'NOTA' | 'RESULTADO' | 'NAO_CONTATAR'

export interface TimelineEvent {
  at: string
  type: TimelineType
  title: string
  detail: string | null
  /** Envio desfeito em 10 s. */
  undone: boolean
  /** Feito pelo sistema (ex.: "sem resposta" automático). */
  auto: boolean
}

export interface Timeline {
  clientId: string
  status: ClientStatus
  noResponseDays: number
  /** Quando vira "sem resposta" se nada acontecer (null = não está esperando o cliente). */
  noResponseAt: string | null
  events: TimelineEvent[]
}

export async function registerOutcome(clientId: string, input: OutcomeInput): Promise<Outcome> {
  const { data } = await api.put<Outcome>(`/api/clients/${clientId}/outcome`, input)
  return data
}

/** respondedOn "2026-12-01"; null = agora. */
export async function markResponded(
  clientId: string,
  note: string | null,
  respondedOn: string | null = null,
): Promise<{ id: string }> {
  const { data } = await api.post<{ id: string }>(`/api/clients/${clientId}/responded`, { note, respondedOn })
  return data
}

export async function addNote(clientId: string, note: string): Promise<void> {
  await api.post(`/api/clients/${clientId}/notes`, { note })
}

export async function fetchTimeline(clientId: string): Promise<Timeline> {
  const { data } = await api.get<Timeline>(`/api/clients/${clientId}/timeline`)
  return data
}
