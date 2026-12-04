import type { SentContact } from '../api/contacts'
import type { QueueOpened } from '../api/queue'
import type { SentState } from './SentNotice'
import { copyImageToClipboard, openBlankTab, sendTabTo } from './whatsapp'

/**
 * O clique de "Abrir WhatsApp" / "Enviar agora", na ordem que o navegador aceita:
 * 1) copia o PNG enquanto esta aba tem o foco (só texto: não há PNG); 2) abre a aba vazia ainda dentro do clique;
 * 3) o backend revalida a trava e registra (ou recusa com o motivo); 4) só então a aba vai
 * para o link da conversa (WhatsApp Web). Recusado: a aba vazia fecha.
 */
export async function openFirstContact(pngUrl: string | null, open: () => Promise<QueueOpened>): Promise<SentState> {
  let copied = false
  if (pngUrl) {
    try {
      await copyImageToClipboard(pngUrl)
      copied = true
    } catch {
      copied = false
    }
  }
  const tab = openBlankTab()
  try {
    const opened = await open()
    return { sent: toSentContact(opened), copied, tabOpened: sendTabTo(tab, opened.waUrl) }
  } catch (e) {
    tab?.close()
    throw e
  }
}

function toSentContact(opened: QueueOpened): SentContact {
  return {
    contactId: opened.contactId,
    kind: 'AMOSTRA',
    url: opened.waUrl,
    message: opened.message,
    locale: opened.locale,
    showcase: null,
    sentAt: opened.sentAt,
    undoUntil: opened.undoUntil,
    followUp: opened.followUp,
    textOnly: opened.textOnly,
  }
}
