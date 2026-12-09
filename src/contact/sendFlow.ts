import type { SentContact } from '../api/contacts'
import type { QueueOpened } from '../api/queue'
import type { SentState } from './SentNotice'
import { copyImageToClipboard, downloadFile, openBlankTab, sendTabTo, videoFileName } from './whatsapp'

/** O que o clique precisa saber antes de chamar o backend. */
export interface FirstContactMedia {
  /** Com imagem: o PNG a copiar enquanto esta aba tem o foco (null nos outros jeitos). */
  pngUrl: string | null
  /** Para o nome do vídeo baixado (primeiro contato com vídeo). */
  businessName: string
}

/**
 * O clique de "Abrir WhatsApp" / "Enviar agora", na ordem que o navegador aceita:
 * 1) com imagem, copia o PNG enquanto esta aba tem o foco; 2) abre a aba vazia ainda dentro do clique;
 * 3) o backend revalida a trava e registra (ou recusa com o motivo); 4) com vídeo, baixa o envio.mp4
 * (vídeo não vai para a área de transferência: eu anexo o arquivo); 5) só então a aba vai para o
 * link da conversa (WhatsApp Web). Recusado: a aba vazia fecha e nada é baixado.
 */
export async function openFirstContact(media: FirstContactMedia, open: () => Promise<QueueOpened>): Promise<SentState> {
  let copied = false
  if (media.pngUrl) {
    try {
      await copyImageToClipboard(media.pngUrl)
      copied = true
    } catch {
      copied = false
    }
  }
  const tab = openBlankTab()
  try {
    const opened = await open()
    if (opened.videoUrl) {
      downloadFile(opened.videoUrl, videoFileName(media.businessName))
    }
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
    firstContactMode: opened.firstContactMode,
    videoUrl: opened.videoUrl,
  }
}
