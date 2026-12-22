import type { RegisteredAnswer, WaitingClient } from '../api/answers'
import { markResponded, registerOutcome, type OutcomeInput, type RefusalReason } from '../api/outcomes'
import { REFUSAL_LABELS } from './labels'

/** Uma resposta que se registra com um clique: "respondeu", ou um resultado sem mais nada a preencher. */
export interface QuickAnswer {
  key: string
  label: string
  result: 'RESPONDEU' | OutcomeInput['result']
  refusalReason: RefusalReason | null
}

const refused = (reason: RefusalReason, label = REFUSAL_LABELS[reason]): QuickAnswer => ({
  key: reason,
  label,
  result: 'RECUSOU',
  refusalReason: reason,
})

/** Os botões da linha: o que mais aparece nas conversas. */
export const MAIN_ANSWERS: QuickAnswer[] = [
  { key: 'RESPONDEU', label: 'Respondeu', result: 'RESPONDEU', refusalReason: null },
  refused('SEM_INTERESSE'),
  refused('RECEBE_MUITAS_OFERTAS'),
  refused('FAZ_COM_IA'),
]

/** A lista "Outra resposta…". "Fechou" e "Outro motivo" pedem mais dados: ficam no Histórico. */
export const OTHER_ANSWERS: QuickAnswer[] = [
  { key: 'AMOSTRA_ACEITA', label: 'Amostra aceita', result: 'AMOSTRA_ACEITA', refusalReason: null },
  refused('JA_TEM_SITE'),
  refused('PRECO'),
  refused('SEM_TEMPO_AGORA'),
  refused('NAO_E_O_DONO'),
  refused('BLOQUEOU_OU_DENUNCIOU', 'Bloqueou ou denunciou (vai para “não contatar”)'),
  { key: 'SEM_WHATSAPP', label: 'WhatsApp não disponível', result: 'SEM_WHATSAPP', refusalReason: null },
]

/** Registra e devolve o id, para desfazer. day "2026-12-17"; null = agora. */
export async function registerQuickAnswer(clientId: string, answer: QuickAnswer, day: string | null): Promise<string> {
  if (answer.result === 'RESPONDEU') {
    return (await markResponded(clientId, null, day)).id
  }
  const saved = await registerOutcome(clientId, {
    result: answer.result,
    decidedOn: day,
    refusalReason: answer.refusalReason,
    refusalNote: null,
    dealValue: null,
    currency: null,
    tier: null,
    monthlyValue: null,
    chosenTemplate: null,
    notes: null,
    // Pedido de parada: a mesma sugestão do formulário do Histórico.
    addToDoNotContact: answer.refusalReason === 'BLOQUEOU_OU_DENUNCIOU',
  })
  return saved.id
}

const RESULT_LABELS: Record<Exclude<RegisteredAnswer['answer'], 'RECUSOU'>, string> = {
  RESPONDEU: 'Respondeu',
  AMOSTRA_ACEITA: 'Amostra aceita',
  FECHADO: 'Fechou',
  SEM_RESPOSTA: 'Sem resposta',
  SEM_WHATSAPP: 'WhatsApp não disponível',
}

/** "Faz com IA", "Amostra aceita"… */
export function answerLabel(answer: RegisteredAnswer['answer'], reason: RefusalReason | null): string {
  if (answer !== 'RECUSOU') return RESULT_LABELS[answer]
  return reason ? REFUSAL_LABELS[reason] : 'Recusou'
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

/** Cada palavra em qualquer campo (nome, cidade, categoria, país), ou 3+ dígitos do telefone. */
export function matchesSearch(client: WaitingClient, countryName: string, search: string): boolean {
  const query = plain(search.trim())
  if (query === '') return true
  const digits = query.replace(/\D/g, '')
  if (digits.length >= 3 && /^[\d\s()+.-]+$/.test(query)) {
    return client.phoneInternational.replace(/\D/g, '').includes(digits)
  }
  const text = plain([client.businessName, client.city, client.category, countryName].join(' '))
  return query.split(/\s+/).every((word) => text.includes(word))
}
