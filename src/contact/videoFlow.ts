import type { SentContact } from '../api/contacts'
import { sendVideo, type SentVideo } from '../api/videos'
import type { SentState } from './SentNotice'
import { downloadFile, openBlankTab, sendTabTo, videoFileName } from './whatsapp'

/**
 * "Enviar vídeo" (HANDOFF §4.9): abre a aba ainda dentro do clique, o backend confere (aceite,
 * vídeo pronto, não contatar) e registra; então baixa o envio.mp4 e leva a aba para a conversa
 * com o texto curto — eu anexo o vídeo e envio. Recusado: a aba vazia fecha.
 */
export async function openVideo(clientId: string, businessName: string): Promise<SentState> {
  const tab = openBlankTab()
  try {
    const sent = await sendVideo(clientId)
    downloadFile(sent.videoUrl, videoFileName(businessName))
    return { sent: toSentContact(sent), copied: false, tabOpened: sendTabTo(tab, sent.waUrl) }
  } catch (e) {
    tab?.close()
    throw e
  }
}

function toSentContact(sent: SentVideo): SentContact {
  return {
    contactId: sent.contactId,
    kind: 'VIDEO',
    url: sent.waUrl,
    message: sent.message,
    locale: sent.locale,
    showcase: null,
    sentAt: sent.sentAt,
    undoUntil: sent.undoUntil,
    followUp: sent.followUp,
  }
}
