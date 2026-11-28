import type { KnownPlace, SearchStatus, WebsiteKind } from '../api/searches'

const DAY_MONTH = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })

export const SEARCH_STATUS_LABELS: Record<SearchStatus, string> = {
  RUNNING: 'Buscando…',
  DONE: 'Concluída',
  FAILED: 'Falhou',
}

export const WEBSITE_LABELS: Record<WebsiteKind, string> = {
  NONE: 'Sem site',
  SOCIAL: 'Só rede social',
  SITE: 'Tem site',
}

/** "Já contatado em 12/11" (HANDOFF §4.2, item 6). */
export function knownLabel(known: KnownPlace): string {
  const date = DAY_MONTH.format(new Date(known.since))
  switch (known.status) {
    case 'CONTATADO':
      return `Já contatado em ${date}`
    case 'IMPORTADO':
      return `Já importado em ${date}`
    case 'DESCARTADO':
      return `Descartado em ${date}`
    case 'VISTO':
      return `Visto em ${date}`
  }
}
