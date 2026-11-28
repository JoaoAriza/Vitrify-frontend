import type { RefusalReason, TimelineType } from '../api/outcomes'

export const REFUSAL_LABELS: Record<RefusalReason, string> = {
  JA_TEM_SITE: 'Já tem site',
  PRECO: 'Preço',
  SEM_INTERESSE: 'Sem interesse',
  SEM_TEMPO_AGORA: 'Sem tempo agora',
  NAO_E_O_DONO: 'Não é o dono',
  BLOQUEOU_OU_DENUNCIOU: 'Bloqueou ou denunciou',
  OUTRO: 'Outro',
}

export const TIMELINE_LABELS: Record<TimelineType, string> = {
  CADASTRO: 'Cadastro',
  VITRINE: 'Vitrines',
  FILA: 'Fila do dia',
  CONTATO: 'WhatsApp',
  RESPOSTA: 'Resposta',
  NOTA: 'Nota',
  RESULTADO: 'Resultado',
  NAO_CONTATAR: 'Não contatar',
}
