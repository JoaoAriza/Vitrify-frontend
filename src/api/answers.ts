import { api } from './client'
import type { ClientStatus } from './clients'
import type { OutcomeResult, RefusalReason } from './outcomes'

/** Quem recebeu o primeiro contato e ainda pode responder. */
export interface WaitingClient {
  clientId: string
  businessName: string
  category: string
  city: string
  countryCode: string
  phoneInternational: string
  status: ClientStatus
  /** O primeiro contato. */
  sentAt: string
}

/** O que foi registrado nas últimas 24 h, para desfazer. */
export interface RegisteredAnswer {
  id: string
  clientId: string
  businessName: string
  answer: 'RESPONDEU' | OutcomeResult
  refusalReason: RefusalReason | null
  /** A data da resposta (pode ser de dias antes do registro). */
  answeredAt: string
  registeredAt: string
  /** false = o cliente já tem algo mais novo que este registro. */
  undoable: boolean
}

export interface Answers {
  waiting: WaitingClient[]
  recent: RegisteredAnswer[]
}

export const ANSWERS_KEY = ['answers'] as const

export async function fetchAnswers(): Promise<Answers> {
  const { data } = await api.get<Answers>('/api/answers')
  return data
}

/** O registro some e o cliente volta à situação de antes; 409 com o motivo se não dá mais. */
export async function undoAnswer(id: string): Promise<void> {
  await api.post(`/api/answers/${id}/undo`)
}
